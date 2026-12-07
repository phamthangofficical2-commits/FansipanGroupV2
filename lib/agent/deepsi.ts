import "server-only";

export const DEEPSI_MODELS = [
  { id: "deepsi-s1", label: "DeepSI-S1", description: "Suy luận sâu & Tool Calling (Khuyên dùng)" },
  { id: "deepsi-m1", label: "DeepSI-M1", description: "Phản hồi nhanh, độ trễ thấp" },
  { id: "claude-sonnet-5", label: "Claude Sonnet 5", description: "Agentic & Vision (Plus/Ultral)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", description: "Hybrid Reasoning (Plus/Ultral)" },
  { id: "claude-opus-4-8", label: "Claude Opus 4.8", description: "Flagship Reasoning (Plus/Ultral)" },
] as const;

export type DeepSIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface DeepSIToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface DeepSIToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface DeepSIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | DeepSIContentPart[] | null;
  tool_calls?: DeepSIToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface DeepSIChatResponse {
  id?: string;
  model?: string;
  choices?: {
    finish_reason?: string;
    message?: {
      role: "assistant";
      content: string | null;
      tool_calls?: DeepSIToolCall[];
    };
  }[];
  error?: { message?: string; code?: string };
}

function baseUrl() {
  return (process.env.DEEPSI_BASE_URL || "https://service.deepsi.space/v1").replace(/\/+$/, "");
}

function apiKey() {
  const key = process.env.DEEPSI_API_KEY?.trim();
  if (!key) throw new Error("DEEPSI_API_KEY chưa được cấu hình trong biến môi trường.");
  return key;
}

export function defaultDeepSIModel() {
  return process.env.DEEPSI_DEFAULT_MODEL?.trim() || "deepsi-s1";
}

export async function callDeepSIChat(input: {
  model?: string;
  messages: DeepSIMessage[];
  tools?: DeepSIToolDef[];
  temperature?: number;
}): Promise<DeepSIChatResponse> {
  const response = await fetch(`${baseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: input.model || defaultDeepSIModel(),
      messages: input.messages,
      ...(input.tools && input.tools.length > 0
        ? { tools: input.tools, tool_choice: "auto" }
        : {}),
      temperature: input.temperature ?? 0.3,
    }),
    signal: AbortSignal.timeout(90_000),
  });

  const data = (await response.json()) as DeepSIChatResponse;
  if (!response.ok) {
    const msg = data?.error?.message || `DeepSI API error (${response.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function callDeepSIOcr(dataUrl: string): Promise<string> {
  const response = await fetch(`${baseUrl()}/ocr`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "deepsi-v1",
      input: [{ type: "image_url", url: dataUrl }],
    }),
    signal: AbortSignal.timeout(60_000),
  });

  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(`DeepSI OCR error (${response.status}): ${JSON.stringify(data)}`);
  }

  if (typeof data.text === "string") return data.text;
  if (Array.isArray(data.results)) {
    return data.results
      .map((r) => (typeof r === "string" ? r : JSON.stringify(r)))
      .join("\n\n");
  }
  if (Array.isArray(data.choices)) {
    const first = data.choices[0] as { message?: { content?: string } } | undefined;
    if (first?.message?.content) return first.message.content;
  }
  return JSON.stringify(data, null, 2);
}
