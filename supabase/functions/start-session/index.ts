// 연습 시작: ① 이번 달 사용 한도를 서버에서 검사 ② 통과하면 면접관의 첫 질문을 만듭니다.
import { withSupabase } from "npm:@supabase/server@1";
import { anthropic, CLAUDE_MODEL, FALLBACK_OPTIONS, textOf } from "../_shared/claude.ts";
import { fail, json, readJson } from "../_shared/http.ts";
import { buildSystemPrompt, loadPersonaPrompt, toClaudeMessages } from "../_shared/interview.ts";

Deno.serve(
  withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail("METHOD_NOT_ALLOWED", "POST 요청만 받습니다.", 405);

    const userId = ctx.userClaims?.id;
    if (!userId) return fail("UNAUTHORIZED", "로그인이 필요해요.", 401);

    const body = await readJson(req);
    const personaId = typeof body?.personaId === "string" ? body.personaId : "";
    const jobRole = (typeof body?.jobRole === "string" ? body.jobRole : "").trim().slice(0, 100);
    if (!personaId || !jobRole) {
      return fail("BAD_REQUEST", "면접관을 고르고 지원 직무를 입력해 주세요.");
    }

    const admin = ctx.supabaseAdmin;

    // 1) 사용 한도 검사 + 연습 기록 만들기 (데이터베이스 안에서 한 번에, 동시 클릭에도 안전)
    const { data: sessionId, error: rpcError } = await admin.rpc("start_practice_session", {
      p_user_id: userId,
      p_persona_id: personaId,
      p_job_role: jobRole,
    });
    if (rpcError || typeof sessionId !== "string") {
      const msg = rpcError?.message ?? "";
      if (msg.includes("LIMIT_REACHED")) {
        return fail("LIMIT_REACHED", "이번 달 연습 횟수를 모두 사용했어요.", 429);
      }
      if (msg.includes("PERSONA_NOT_FOUND")) {
        return fail("PERSONA_NOT_FOUND", "선택한 면접관을 찾을 수 없어요.", 404);
      }
      console.error("start_practice_session 실패", rpcError);
      return fail("SERVER_ERROR", "연습을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.", 500);
    }

    // 2) 면접관의 인사와 첫 질문 만들기
    try {
      const personaPrompt = await loadPersonaPrompt(admin, personaId);
      if (!personaPrompt) throw new Error("persona prompt missing");

      const response = await anthropic.beta.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4000,
        output_config: { effort: "low" },
        system: buildSystemPrompt(personaPrompt, jobRole, 1, false),
        messages: toClaudeMessages(jobRole, []),
        ...FALLBACK_OPTIONS,
      });
      if (response.stop_reason === "refusal") throw new Error("refusal");
      const text = textOf(response.content);
      if (!text) throw new Error("empty response");

      const { data: saved, error: insertError } = await admin
        .from("messages")
        .insert({ session_id: sessionId, role: "interviewer", content: text })
        .select("id, role, content")
        .single();
      if (insertError) throw insertError;

      await admin.rpc("add_session_usage", {
        p_session_id: sessionId,
        p_input: response.usage.input_tokens,
        p_output: response.usage.output_tokens,
        p_question_delta: 1,
      });

      return json({ sessionId, message: saved });
    } catch (err) {
      console.error("첫 질문 생성 실패", err);
      // 실패한 시도는 횟수에서 빼 줍니다.
      await admin.from("sessions").delete().eq("id", sessionId);
      return fail(
        "AI_ERROR",
        "면접관을 불러오지 못했어요. 이번 시도는 횟수에서 빠졌으니 잠시 뒤 다시 시도해 주세요.",
        502,
      );
    }
  }),
);
