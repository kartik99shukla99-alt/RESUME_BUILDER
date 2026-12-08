import { NextResponse } from "next/server";

export type ApiErrorCode = "VALIDATION" | "PARSE" | "LLM" | "GUARDRAIL" | "EXPORT";

export function methodNotAllowed(stage: string): NextResponse {
  return NextResponse.json({ error: { code: "VALIDATION" satisfies ApiErrorCode, message: "Method not allowed", stage } }, { status: 405 });
}

export function apiError(code: ApiErrorCode, stage: string, message: string, status = 400): NextResponse {
  return NextResponse.json({ error: { code, message, stage } }, { status });
}

export function stubNotImplemented(stage: string, message: string): NextResponse {
  return NextResponse.json({ ok: false, reason: "phase-0-stub", error: { code: "VALIDATION" satisfies ApiErrorCode, message, stage } });
}
