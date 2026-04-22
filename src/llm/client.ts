import Anthropic from "@anthropic-ai/sdk";
import { Track, TrackSchema } from "./schema";
import { SYSTEM_PROMPT, userPromptForGenerate, userPromptForEdit } from "./prompts";

export type LlmResult =
  | { ok: true; track: Track; usage: { input: number; output: number } }
  | { ok: false; error: string; raw?: string };

function makeClient(apiKey: string) {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

function extractJson(text: string): string {
  const fence = /```(?:json)?\n?([\s\S]*?)```/.exec(text);
  if (fence) return fence[1].trim();
  return text.trim();
}

async function callOnce(
  client: Anthropic,
  model: string,
  user: string,
): Promise<{ text: string; usage: { input: number; output: number } }> {
  const resp = await client.messages.create({
    model,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: user }],
  });
  const text = resp.content
    .map((c) => (c.type === "text" ? c.text : ""))
    .join("");
  return {
    text,
    usage: { input: resp.usage.input_tokens, output: resp.usage.output_tokens },
  };
}

async function tryParse(
  client: Anthropic,
  model: string,
  user: string,
): Promise<LlmResult> {
  let last = await callOnce(client, model, user);
  let extracted = extractJson(last.text);
  let parsed = TrackSchema.safeParse(safeJson(extracted));
  if (parsed.success) {
    return { ok: true, track: parsed.data, usage: last.usage };
  }
  // one retry with the validation error appended
  const retry = await callOnce(
    client,
    model,
    `${user}\n\nYour previous response failed validation: ${parsed.error.message}\nReturn ONLY a valid JSON object that matches the schema.`,
  );
  extracted = extractJson(retry.text);
  parsed = TrackSchema.safeParse(safeJson(extracted));
  if (parsed.success) {
    return {
      ok: true,
      track: parsed.data,
      usage: {
        input: last.usage.input + retry.usage.input,
        output: last.usage.output + retry.usage.output,
      },
    };
  }
  return { ok: false, error: parsed.error.message, raw: retry.text };
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export async function generateTrack(
  apiKey: string,
  model: string,
  prompt: string,
): Promise<LlmResult> {
  if (!apiKey) return { ok: false, error: "Missing API key" };
  const client = makeClient(apiKey);
  return tryParse(client, model, userPromptForGenerate(prompt));
}

export async function editTrack(
  apiKey: string,
  model: string,
  prompt: string,
  current: Track,
): Promise<LlmResult> {
  if (!apiKey) return { ok: false, error: "Missing API key" };
  const client = makeClient(apiKey);
  return tryParse(
    client,
    model,
    userPromptForEdit(prompt, JSON.stringify(current)),
  );
}
