import "server-only";
import Groq, { APIError } from "groq-sdk";
import type { ChatCompletionCreateParamsNonStreaming } from "groq-sdk/resources/chat/completions";
import { z, type ZodType } from "zod";
import { loadPrompt, type PromptName } from "@/lib/prompts";

const structuredOutputModels = new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "meta-models/muse-spark-open",
]);

export class LlmError extends Error {
  constructor(public readonly stage: string, message = "The language model could not complete this step. Please try again.", public readonly httpStatus = 502) {
    super(message);
    this.name = "LlmError";
  }
}

type CompleteJsonOptions<T> = {
  stage: string;
  prompt: PromptName;
  input: unknown;
  schema: ZodType<T>;
  temperature?: number;
  maxTokens?: number;
};

function makeClient(stage: string) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new LlmError(stage, "Groq is not configured. Add GROQ_API_KEY to the server environment.");
  return new Groq({ apiKey, maxRetries: 0, timeout: 45_000 });
}

function providerErrorCode(error: APIError): string | undefined {
  const body = error.error;
  if (!body || typeof body !== "object") return undefined;
  if ("code" in body && typeof body.code === "string") return body.code;
  if ("error" in body && body.error && typeof body.error === "object" && "code" in body.error && typeof body.error.code === "string") {
    return body.error.code;
  }
  return undefined;
}

function logRequestFailure(stage: string, error: unknown) {
  if (process.env.NODE_ENV !== "development") return;
  const status = error instanceof APIError ? error.status : undefined;
  const name = error instanceof Error ? error.name : "UnknownError";
  const code = error instanceof APIError ? providerErrorCode(error) : undefined;
  const retryAfter = error instanceof APIError ? error.headers?.get("retry-after") : undefined;
  const remainingRequests = error instanceof APIError ? error.headers?.get("x-ratelimit-remaining-requests") : undefined;
  const remainingTokens = error instanceof APIError ? error.headers?.get("x-ratelimit-remaining-tokens") : undefined;
  console.error(`[Groq ${stage}] request failed`, { status, name, code, retryAfter, remainingRequests, remainingTokens });
}

function parseJson(content: string): unknown {
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

function formatIssues(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  return error.issues.map((issue) => `${issue.path.map(String).join(".") || "response"}: ${issue.message}`).join("\n");
}

export async function completeJson<T>(options: CompleteJsonOptions<T>): Promise<T> {
  const prompt = loadPrompt(options.prompt);
  const userPrompt = prompt.userPromptTemplate(options.input);
  const client = makeClient(options.stage);
  const model = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
  let responseFormat: ChatCompletionCreateParamsNonStreaming["response_format"] = { type: "json_object" };
  if (structuredOutputModels.has(model)) {
    try {
      responseFormat = {
        type: "json_schema",
        json_schema: {
          name: options.prompt.replaceAll("-", "_"),
          strict: false,
          schema: z.toJSONSchema(options.schema, { unrepresentable: "any" }),
        },
      };
    } catch {
      throw new LlmError(options.stage, "The configured response schema could not be sent to Groq.");
    }
  }

  async function request(userContent: string, allowRateLimitRetry = true, format = responseFormat): Promise<string> {
    try {
      const response = await client.chat.completions.create({
        model,
        messages: [
          { role: "system", content: `${prompt.systemPrompt}\nReturn a valid JSON object only. Do not use markdown fences.` },
          { role: "user", content: userContent },
        ],
        response_format: format,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 2500,
      });
      return response.choices[0]?.message?.content ?? "";
    } catch (error) {
      if (error instanceof APIError && format?.type === "json_schema" && providerErrorCode(error) === "json_validate_failed") {
        return request(userContent, allowRateLimitRetry, { type: "json_object" });
      }
      const retryAfter = error instanceof APIError && error.status === 429
        ? Number(error.headers?.get("retry-after"))
        : NaN;
      if (allowRateLimitRetry && Number.isFinite(retryAfter) && retryAfter >= 1 && retryAfter <= 60) {
        await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000 + 250));
        return request(userContent, false, format);
      }
      throw error;
    }
  }

  let firstContent: string;
  try {
    firstContent = await request(userPrompt);
  } catch (error) {
    logRequestFailure(options.stage, error);
    if (error instanceof APIError && error.status === 429) {
      const retryAfter = error.headers?.get("retry-after");
      const retryText = retryAfter ? ` Try again in ${retryAfter} seconds.` : " Try again shortly.";
      throw new LlmError(options.stage, `Groq is rate-limiting requests.${retryText}`, 429);
    }
    if (error instanceof APIError && (error.status === 401 || error.status === 403)) {
      throw new LlmError(options.stage, "Groq rejected the API credentials. Check GROQ_API_KEY in the server .env file.", 502);
    }
    if (!(error instanceof APIError) || error.status === undefined) {
      throw new LlmError(options.stage, "Could not connect to Groq. Check the server's internet connection and try again.", 502);
    }
    throw new LlmError(options.stage);
  }

  let validationMessage = "The response was not valid JSON.";
  try {
    const firstValue = parseJson(firstContent);
    const firstParse = options.schema.safeParse(firstValue);
    if (firstParse.success) return firstParse.data;
    validationMessage = formatIssues(firstParse.error);
    if (process.env.NODE_ENV === "development") {
      const rootKeys = firstValue && typeof firstValue === "object" && !Array.isArray(firstValue) ? Object.keys(firstValue) : [];
      console.error(`[Groq ${options.stage}] response schema mismatch`, { rootKeys, issues: validationMessage });
    }
  } catch {
    // Invalid JSON receives the same single repair attempt as a schema mismatch.
  }

  try {
    const repairContent = await request(`${userPrompt}\n\nThe previous response failed validation. Correct it to satisfy these issues exactly:\n${validationMessage}\nReturn the complete corrected JSON object only.`, true, { type: "json_object" });
    const repaired = parseJson(repairContent);
    const secondParse = options.schema.safeParse(repaired);
    if (secondParse.success) return secondParse.data;
    if (process.env.NODE_ENV === "development") {
      const rootKeys = repaired && typeof repaired === "object" && !Array.isArray(repaired) ? Object.keys(repaired) : [];
      console.error(`[Groq ${options.stage}] repair schema mismatch`, { rootKeys, issues: formatIssues(secondParse.error) });
    }
  } catch (error) {
    logRequestFailure(`${options.stage} repair`, error);
    if (error instanceof APIError && error.status === 429) {
      const retryAfter = error.headers?.get("retry-after");
      const retryText = retryAfter ? ` Try again in ${retryAfter} seconds.` : " Try again shortly.";
      throw new LlmError(options.stage, `Groq is rate-limiting requests.${retryText}`, 429);
    }
  }
  throw new LlmError(options.stage, "The model returned data that did not match the expected format. Please try again.");
}
