import { requestUrl } from "obsidian";
import { coerceFieldValue, extractNoteTitle } from "../frontmatter/smart-mapper";
import type { HttpRequestFn } from "../github/client";
import type { AISettings, AstroSchemaField, NoteContext } from "../types";

const defaultObsidianTransport: HttpRequestFn = async ({
  url,
  method,
  headers,
  body,
}) => {
  const res = await requestUrl({
    url,
    method,
    headers,
    body,
    throw: false,
  });
  let parsedJson: unknown = null;
  try {
    parsedJson = res.json;
  } catch {
    parsedJson = null;
  }
  return {
    status: res.status,
    json: parsedJson,
    text: res.text,
  };
};

export function normalizeOpenAIBaseUrl(rawUrl: string): string {
  let trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return "https://api.openai.com/v1";
  }
  if (trimmed.endsWith("/chat/completions")) {
    trimmed = trimmed.slice(0, -"/chat/completions".length);
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.pathname || parsed.pathname === "/") {
      return `${trimmed}/v1`;
    }
  } catch {
    // Keep as-is if URL parsing fails; caller will surface network error
  }
  return trimmed;
}

function tryParsePlainObject(text: string): Record<string, unknown> | null {
  const parsed = JSON.parse(text) as unknown;
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as Record<string, unknown>;
  }
  return null;
}

/**
 * Extract JSON object from LLM output, stripping optional `<think>...</think>` blocks
 * and Markdown code fences.
 */
export function extractJsonObjectFromText(rawText: string): Record<string, unknown> {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const fenceMatch = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : withoutThink).trim();

  try {
    const direct = tryParsePlainObject(candidate);
    if (direct) return direct;
  } catch {
    // Fall through to brace extraction
  }

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const slice = candidate.slice(firstBrace, lastBrace + 1);
    const extracted = tryParsePlainObject(slice);
    if (extracted) return extracted;
  }

  throw new Error("AI response did not contain a valid JSON object.");
}

export class OpenAICompatibleClient {
  constructor(
    private readonly settings: AISettings,
    private readonly transport: HttpRequestFn = defaultObsidianTransport
  ) {}

  private baseUrl(): string {
    return normalizeOpenAIBaseUrl(this.settings.baseUrl);
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.settings.apiKey.trim()) {
      headers.Authorization = `Bearer ${this.settings.apiKey.trim()}`;
    }
    return headers;
  }

  async fetchModels(): Promise<string[]> {
    if (!this.settings.baseUrl.trim()) {
      throw new Error("请先配置 OpenAI API URL。");
    }

    const url = `${this.baseUrl()}/models`;
    const res = await this.transport({
      url,
      method: "GET",
      headers: this.headers(),
    });

    if (res.status < 200 || res.status >= 300) {
      const msg =
        (res.json as { error?: { message?: string }; message?: string } | null)?.error
          ?.message ||
        (res.json as { message?: string } | null)?.message ||
        res.text ||
        `HTTP ${res.status}`;
      throw new Error(`获取模型列表失败 (${res.status}): ${msg}`);
    }

    const payload = res.json as {
      data?: Array<{ id?: string }>;
      models?: Array<{ id?: string } | string>;
    } | null;

    const ids = new Set<string>();
    if (Array.isArray(payload?.data)) {
      for (const item of payload.data) {
        if (typeof item?.id === "string" && item.id.trim()) {
          ids.add(item.id.trim());
        }
      }
    } else if (Array.isArray(payload?.models)) {
      for (const item of payload.models) {
        if (typeof item === "string" && item.trim()) {
          ids.add(item.trim());
        } else if (item && typeof item === "object" && typeof item.id === "string") {
          ids.add(item.id.trim());
        }
      }
    }

    return Array.from(ids).sort((a, b) => a.localeCompare(b));
  }

  async generateFrontmatter(params: {
    collectionName: string;
    fields: AstroSchemaField[];
    note: NoteContext;
    currentValues: Record<string, unknown>;
    targetFieldNames?: string[];
  }): Promise<Record<string, unknown>> {
    if (!this.settings.baseUrl.trim()) {
      throw new Error("请先在设置中配置 AI API URL。");
    }
    if (!this.settings.model.trim()) {
      throw new Error("请先在设置中选择或填写 AI 模型名称。");
    }

    const writableFields = params.fields.filter((f) => {
      if (f.type === "image") return false;
      if (params.targetFieldNames && params.targetFieldNames.length > 0) {
        return params.targetFieldNames.includes(f.name);
      }
      return true;
    });

    if (writableFields.length === 0) {
      return {};
    }

    const schemaSpec = writableFields.map((f) => ({
      name: f.name,
      type: f.type,
      required: f.required,
      ...(f.itemType ? { itemType: f.itemType } : {}),
      ...(f.enumValues?.length ? { allowedValues: f.enumValues } : {}),
      ...(f.defaultValue !== undefined ? { defaultValue: f.defaultValue } : {}),
      ...(f.description ? { description: f.description } : {}),
    }));

    const maxBodyChars = 12000;
    const bodyText =
      params.note.body.length > maxBodyChars
        ? `${params.note.body.slice(0, maxBodyChars)}\n\n[...内容已截断...]`
        : params.note.body;

    const systemPrompt = [
      "You are an assistant that generates structured Astro Content Collection YAML frontmatter metadata from an Obsidian Markdown note.",
      "Follow each target field's type, description, and constraints strictly.",
      "Return ONLY a single valid JSON object whose keys are the requested field names. Do not wrap in markdown or add commentary.",
      "Rules:",
      "- For `date` fields, output ISO date string `YYYY-MM-DD`.",
      "- For `array` fields, output a JSON array of strings.",
      "- For `boolean` fields, output JSON boolean `true` or `false`.",
      "- For `number` fields, output a JSON number.",
      "- For `enum` fields, pick strictly one of `allowedValues`.",
      "- Use the same language as the article unless the field description specifies otherwise (e.g. English/pinyin URL slug).",
    ].join("\n");

    const userPrompt = JSON.stringify(
      {
        collection: params.collectionName,
        noteFileName: params.note.fileName,
        detectedTitle: extractNoteTitle(params.note),
        today: new Date().toISOString().slice(0, 10),
        existingNoteFrontmatter: params.note.frontmatter,
        currentResolvedValues: params.currentValues,
        targetFieldsSchema: schemaSpec,
        articleContent: bodyText,
      },
      null,
      2
    );

    const requestBodyBase: Record<string, unknown> = {
      model: this.settings.model.trim(),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    };

    if (this.settings.reasoningEffort && this.settings.reasoningEffort !== "none") {
      requestBodyBase.reasoning_effort = this.settings.reasoningEffort;
    }

    const chatUrl = `${this.baseUrl()}/chat/completions`;
    let res = await this.transport({
      url: chatUrl,
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(requestBodyBase),
    });

    // Retry without `response_format` if third-party OpenAI-compatible provider rejects it
    if (
      res.status === 400 &&
      /response_format|json_object/i.test(res.text)
    ) {
      const fallbackBody = { ...requestBodyBase };
      delete fallbackBody.response_format;
      res = await this.transport({
        url: chatUrl,
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(fallbackBody),
      });
    }

    if (res.status < 200 || res.status >= 300) {
      const msg =
        (res.json as { error?: { message?: string }; message?: string } | null)?.error
          ?.message ||
        (res.json as { message?: string } | null)?.message ||
        res.text ||
        `HTTP ${res.status}`;
      throw new Error(`AI 请求失败 (${res.status}): ${msg}`);
    }

    interface ChatResp {
      choices?: Array<{
        message?: { content?: string | null };
      }>;
    }
    const data = res.json as ChatResp | null;
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent || typeof rawContent !== "string") {
      throw new Error("AI 返回内容为空。");
    }

    const parsedJson = extractJsonObjectFromText(rawContent);
    const result: Record<string, unknown> = {};
    for (const field of writableFields) {
      if (Object.prototype.hasOwnProperty.call(parsedJson, field.name)) {
        const coerced = coerceFieldValue(parsedJson[field.name], field);
        if (coerced !== undefined) {
          result[field.name] = coerced;
        }
      }
    }

    return result;
  }
}
