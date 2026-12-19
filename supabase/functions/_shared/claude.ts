// Claude API 호출은 이 파일 한 곳에서만 합니다.
// API 키는 Supabase 비밀 금고(Edge Function Secrets)의 ANTHROPIC_API_KEY 에서만 읽습니다.
import Anthropic from "npm:@anthropic-ai/sdk@1.22.0";

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
if (!apiKey) {
  console.error("ANTHROPIC_API_KEY 비밀값이 설정되지 않았습니다.");
}

export const anthropic = new Anthropic({ apiKey });

// 모델은 비밀값 CLAUDE_MODEL 로 바꿀 수 있습니다. (예: claude-sonnet-5-5 로 바꾸면 더 저렴)
export const CLAUDE_MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-5";

// 안전 장치: 드물게 모델이 답을 거절하면, 서버가 같은 요청을 대체 모델로 다시 시도합니다.
export const FALLBACK_OPTIONS = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

export function textOf(content: Array<{ type: string; text?: string }>): string {
  return content
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("")
    .trim();
}
