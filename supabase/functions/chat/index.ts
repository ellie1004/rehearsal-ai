// 대화 한 턴: 지원자의 답변을 받아 면접관의 다음 말을 만듭니다.
import { withSupabase } from "npm:@supabase/server@1";
import { anthropic, CLAUDE_MODEL, FALLBACK_OPTIONS, textOf } from "../_shared/claude.ts";
import { fail, json, readJson } from "../_shared/http.ts";
import {
  buildSystemPrompt,
  loadMessages,
  loadPersonaPrompt,
  MAX_ANSWER_CHARS,
  MAX_QUESTIONS,
  toClaudeMessages,
} from "../_shared/interview.ts";

Deno.serve(
  withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail("METHOD_NOT_ALLOWED", "POST 요청만 받습니다.", 405);

    const userId = ctx.userClaims?.id;
    if (!userId) return fail("UNAUTHORIZED", "로그인이 필요해요.", 401);

    const body = await readJson(req);
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
    const answer = (typeof body?.answer === "string" ? body.answer : "").trim();
    if (!sessionId || !answer) return fail("BAD_REQUEST", "답변을 입력해 주세요.");
    if (answer.length > MAX_ANSWER_CHARS) {
      return fail("TOO_LONG", `답변은 ${MAX_ANSWER_CHARS}자 이내로 써 주세요.`);
    }

    const admin = ctx.supabaseAdmin;

    // 본인의 진행 중인 연습인지 확인
    const { data: session } = await admin
      .from("sessions")
      .select("id, persona_id, job_role, status, question_count")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!session) return fail("NOT_FOUND", "연습 기록을 찾을 수 없어요.", 404);
    if (session.status !== "active") return fail("SESSION_CLOSED", "이미 끝난 연습이에요.", 409);
    if (session.question_count > MAX_QUESTIONS) {
      return fail("INTERVIEW_DONE", "면접이 끝났어요. 리포트를 받아 보세요.", 409);
    }

    const isClosing = session.question_count >= MAX_QUESTIONS;
    const nextQuestionNumber = session.question_count + 1;

    try {
      const personaPrompt = await loadPersonaPrompt(admin, session.persona_id);
      if (!personaPrompt) throw new Error("persona prompt missing");

      const history = await loadMessages(admin, sessionId);
      const messages = toClaudeMessages(session.job_role, [
        ...history,
        { role: "candidate", content: answer },
      ]);

      const response = await anthropic.beta.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4000,
        output_config: { effort: "low" },
        system: buildSystemPrompt(personaPrompt, session.job_role, nextQuestionNumber, isClosing),
        messages,
        ...FALLBACK_OPTIONS,
      });
      if (response.stop_reason === "refusal") throw new Error("refusal");
      const text = textOf(response.content);
      if (!text) throw new Error("empty response");

      // 면접관 답이 만들어진 뒤에 두 줄을 함께 저장합니다. (실패하면 아무것도 저장하지 않음)
      const { data: saved, error: insertError } = await admin
        .from("messages")
        .insert([
          { session_id: sessionId, role: "candidate", content: answer },
          { session_id: sessionId, role: "interviewer", content: text },
        ])
        .select("id, role, content")
        .order("id", { ascending: true });
      if (insertError) throw insertError;

      await admin.rpc("add_session_usage", {
        p_session_id: sessionId,
        p_input: response.usage.input_tokens,
        p_output: response.usage.output_tokens,
        p_question_delta: 1,
      });

      return json({ messages: saved, done: isClosing });
    } catch (err) {
      console.error("대화 생성 실패", err);
      return fail("AI_ERROR", "면접관이 잠시 대답하지 못했어요. 같은 답변으로 다시 보내 주세요.", 502);
    }
  }),
);
