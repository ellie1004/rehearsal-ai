export type Persona = {
  id: string;
  name: string;
  role_title: string;
  difficulty: number;
  tagline: string;
  description: string;
  avatar_emoji: string;
  sort_order: number;
};

export type ChatMessage = {
  id: number;
  role: "interviewer" | "candidate";
  content: string;
};

export type Usage = { plan: "free" | "basic" | "pro"; used: number; monthly_limit: number };

export const DIFFICULTY_LABEL: Record<number, string> = { 1: "친절", 2: "보통", 3: "압박" };
export const PLAN_LABEL: Record<string, string> = { free: "무료", basic: "베이직", pro: "프로" };
