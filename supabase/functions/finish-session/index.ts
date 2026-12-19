// 연습 끝내기: 대화를 읽고 피드백 리포트를 만듭니다. (stop: true 이면 리포트 없이 멈추기)
import { withSupabase } from "npm:@supabase/server@1";
import { betaJSONSchemaOutputFormat } from "npm:@anthropic-ai/sdk@1.22.0/helpers/beta/json-schema";
import { anthropic, CLAUDE_MODEL, FALLBACK_OPTIONS } from "../_shared/claude.ts";
import { fail, json, readJson } from "../_shared/http.ts";
import { loadMessages } from "../_shared/interview.ts";

const itemSchema = {
  type: "object",
  properties: {
    title: { type: "string", description: "한 줄 제목 (20자 안팎)" },
    detail: { type: "string", description: "대화 속 실제 표현을 근거로 든 2~3문장 설명" },
  },
  required: ["title", "detail"],
  additionalProperties: false,
} as const;

const reportSchema = {
  type: "object",
  properties: {
    overall_score: { type: "integer", description: "0~100 사이 종합 점수" },
    summary: { type: "string", description: "전체 총평 2~3문장" },
    strengths: { type: "array", items: itemSchema, description: "강점 정확히 3개" },
    improvements: { type: "array", items: itemSchema, description: "고칠 점 정확히 3개" },
    model_answers: {
      type: "array",
      description: "아쉬웠던 답변 2~3개에 대한 '이렇게 말했다면' 모범 답변",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          my_answer: { type: "string", description: "지원자가 실제로 한 답변 요약" },
          better_answer: { type: "string", description: "지원자의 경험을 살린 개선된 답변 예시" },
        },
        required: ["question", "my_answer", "better_answer"],
        additionalProperties: false,
      },
    },
    next_practice: {
      type: "object",
      properties: {
        persona_id: { type: "string", description: "다음에 연습할 면접관 id" },
        reason: { type: "string", description: "추천 이유와 다음 연습에서 집중할 점 1~2문장" },
      },
      required: ["persona_id", "reason"],
      additionalProperties: false,
    },
  },
  required: ["overall_score", "summary", "strengths", "improvements", "model_answers", "next_practice"],
  additionalProperties: false,
} as const;

const COACH_PROMPT = `
당신은 23년 경력의 진로·취업 교육 전문가이자 면접 코치입니다.
지원자가 가상 면접관과 나눈 면접 연습 대화를 읽고, 다음 연습이 나아지도록 돕는 피드백 리포트를 씁니다.

[원칙]
- 좋은 피드백은 "목표 대비 지금 어디쯤인지, 무엇을 잘했고, 다음에 무엇을 하면 되는지"를 알려 줍니다.
- 칭찬과 지적 모두 대화 속 실제 표현을 짧게 인용하거나 짚어서 근거를 댑니다. 막연한 말은 쓰지 않습니다.
- 지원자를 평가하는 말투가 아니라, 옆에서 코칭하는 따뜻하고 구체적인 존댓말로 씁니다.
- 모범 답변은 지원자가 말한 경험을 살려서 다시 쓴 예시로, 두괄식·구체적 사례·결과(가능하면 숫자)를 담습니다.
- 합격 가능성을 예측하거나 보장하지 않습니다. 이 리포트는 연습을 위한 참고 자료입니다.
- 점수는 답변의 구체성, 논리, 직무 연관성, 태도를 종합해 0~100점으로 매깁니다. 답변이 매우 적으면 낮게 매기고 그 이유를 총평에 씁니다.
- strengths 와 improvements 는 각각 정확히 3개, model_answers 는 2~3개를 씁니다.
`.trim();

Deno.serve(
  withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail("METHOD_NOT_ALLOWED", "POST 요청만 받습니다.", 405);

    const userId = ctx.userClaims?.id;
    if (!userId) return fail("UNAUTHORIZED", "로그인이 필요해요.", 401);

    const body = await readJson(req);
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
    const stopOnly = body?.stop === true;
    if (!sessionId) return fail("BAD_REQUEST", "연습 번호가 필요해요.");

    const admin = ctx.supabaseAdmin;

    const { data: session } = await admin
      .from("sessions")
      .select("id, persona_id, job_role, status")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!session) return fail("NOT_FOUND", "연습 기록을 찾을 수 없어요.", 404);

    // 이미 리포트가 있으면 그대로 사용
    const { data: existing } = await admin
      .from("report_summaries")
      .select("session_id")
      .eq("session_id", sessionId)
      .maybeSingle();
    if (existing) return json({ ok: true, hasReport: true });

    const history = await loadMessages(admin, sessionId);
    const answerCount = history.filter((m) => m.role === "candidate").length;

    // "멈추기" 이거나 답변이 하나도 없으면 리포트 없이 종료
    if (stopOnly || answerCount === 0) {
      await admin
        .from("sessions")
        .update({ status: "stopped", finished_at: new Date().toISOString() })
        .eq("id", sessionId)
        .eq("status", "active");
      return json({ ok: true, hasReport: false });
    }

    const { data: personas } = await admin
      .from("personas")
      .select("id, name, difficulty")
      .eq("is_active", true)
      .order("sort_order");
    const personaIds = (personas ?? []).map((p) => p.id as string);
    const personaList = (personas ?? [])
      .map((p) => `- ${p.id}: ${p.name} (난이도 ${p.difficulty})`)
      .join("\n");

    const transcript = history
      .map((m) => `${m.role === "interviewer" ? "면접관" : "지원자"}: ${m.content}`)
      .join("\n\n");

    try {
      const response = await anthropic.beta.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: 16000,
        output_config: { effort: "medium", format: betaJSONSchemaOutputFormat(reportSchema) },
        system: COACH_PROMPT,
        messages: [
          {
            role: "user",
            content:
              `[지원 직무] ${session.job_role}\n[이번 면접관] ${session.persona_id}\n\n` +
              `[다음 연습 추천에 쓸 수 있는 면접관 id]\n${personaList}\n\n` +
              `[면접 대화 기록]\n${transcript}`,
          },
        ],
        ...FALLBACK_OPTIONS,
      });
      if (response.stop_reason === "refusal") throw new Error("refusal");
      const report = response.parsed_output;
      if (!report) throw new Error("report parse failed");

      const strengths = report.strengths.slice(0, 3);
      const improvements = report.improvements.slice(0, 3);
      const score = Math.max(0, Math.min(100, Math.round(report.overall_score)));
      const nextPersona = personaIds.includes(report.next_practice.persona_id)
        ? report.next_practice.persona_id
        : session.persona_id;

      const { error: summaryError } = await admin.from("report_summaries").insert({
        session_id: sessionId,
        user_id: userId,
        overall_score: score,
        summary: report.summary,
        strength_titles: strengths.map((s) => s.title),
        improvement_titles: improvements.map((s) => s.title),
      });
      if (summaryError) throw summaryError;

      const { error: detailError } = await admin.from("report_details").insert({
        session_id: sessionId,
        user_id: userId,
        strengths,
        improvements,
        model_answers: report.model_answers.slice(0, 3),
        next_practice: { persona_id: nextPersona, reason: report.next_practice.reason },
      });
      if (detailError) throw detailError;

      await admin
        .from("sessions")
        .update({ status: "finished", finished_at: new Date().toISOString() })
        .eq("id", sessionId);
      await admin.rpc("add_session_usage", {
        p_session_id: sessionId,
        p_input: response.usage.input_tokens,
        p_output: response.usage.output_tokens,
        p_question_delta: 0,
      });

      return json({ ok: true, hasReport: true });
    } catch (err) {
      console.error("리포트 생성 실패", err);
      await admin.from("report_summaries").delete().eq("session_id", sessionId);
      return fail("AI_ERROR", "리포트를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.", 502);
    }
  }),
);
