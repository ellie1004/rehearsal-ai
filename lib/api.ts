"use client";

import { FunctionsHttpError } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

// 서버 기능(Edge Function)을 부르는 공통 도구입니다. Claude 는 서버에서만 호출됩니다.
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<ApiResult<T>> {
  const { data, error } = await getSupabase().functions.invoke(name, { body });
  if (!error) return { ok: true, data: data as T };

  if (error instanceof FunctionsHttpError) {
    try {
      const payload = (await error.context.json()) as { error?: string; message?: string };
      return {
        ok: false,
        code: payload.error ?? "UNKNOWN",
        message: payload.message ?? "잠시 문제가 생겼어요. 다시 시도해 주세요.",
      };
    } catch {
      /* 아래 기본 메시지 사용 */
    }
  }
  return { ok: false, code: "NETWORK", message: "서버와 연결하지 못했어요. 인터넷 연결을 확인해 주세요." };
}
