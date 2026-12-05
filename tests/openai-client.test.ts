import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
  requestUrl: vi.fn(),
}));

import {
  extractJsonObjectFromText,
  normalizeOpenAIBaseUrl,
  OpenAICompatibleClient,
} from "../src/ai/openai-client";
import type { HttpRequestFn } from "../src/github/client";
import type { AstroSchemaField, NoteContext } from "../src/types";

describe("OpenAICompatibleClient", () => {
  it("normalizes OpenAI-compatible base URLs properly", () => {
    expect(normalizeOpenAIBaseUrl("https://api.openai.com")).toBe(
      "https://api.openai.com/v1"
    );
    expect(normalizeOpenAIBaseUrl("https://api.openai.com/v1/")).toBe(
      "https://api.openai.com/v1"
    );
    expect(normalizeOpenAIBaseUrl("https://openrouter.ai/api/v1/chat/completions")).toBe(
      "https://openrouter.ai/api/v1"
    );
    expect(normalizeOpenAIBaseUrl("http://localhost:11434/v1")).toBe(
      "http://localhost:11434/v1"
    );
  });

  it("extracts JSON from reasoning <think> blocks and markdown code fences", () => {
    const raw = `<think>Let me analyze the post.</think>
\`\`\`json
{
  "title": "Astro 指南",
  "tags": ["astro", "obsidian"]
}
\`\`\``;
    expect(extractJsonObjectFromText(raw)).toEqual({
      title: "Astro 指南",
      tags: ["astro", "obsidian"],
    });
  });

  it("fetches and sorts available models from /models endpoint", async () => {
    const transport: HttpRequestFn = async ({ url, method }) => {
      expect(method).toBe("GET");
      expect(url).toBe("https://api.example.com/v1/models");
      return {
        status: 200,
        text: "",
        json: {
          data: [{ id: "gpt-4o" }, { id: "deepseek-reasoner" }, { id: "gpt-4o" }],
        },
      };
    };

    const client = new OpenAICompatibleClient(
      {
        baseUrl: "https://api.example.com",
        apiKey: "sk-test",
        model: "",
        availableModels: [],
        reasoningEffort: "none",
      },
      transport
    );

    const models = await client.fetchModels();
    expect(models).toEqual(["deepseek-reasoner", "gpt-4o"]);
  });

  it("sends field descriptions and reasoning_effort when enabled, and skips image fields", async () => {
    let capturedBody: Record<string, unknown> = {};
    const transport: HttpRequestFn = async ({ url, body }) => {
      expect(url).toBe("https://api.openai.com/v1/chat/completions");
      capturedBody = JSON.parse(body ?? "{}");
      return {
        status: 200,
        text: "",
        json: {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  id: "astro-guide",
                  description: "简短介绍 Astro 与 Obsidian 发布流程。",
                  tags: ["astro", "obsidian"],
                  draft: false,
                  heroImage: "./should-be-ignored.png",
                }),
              },
            },
          ],
        },
      };
    };

    const client = new OpenAICompatibleClient(
      {
        baseUrl: "https://api.openai.com/v1",
        apiKey: "sk-test",
        model: "o3-mini",
        availableModels: ["o3-mini"],
        reasoningEffort: "high",
      },
      transport
    );

    const fields: AstroSchemaField[] = [
      {
        name: "id",
        type: "string",
        required: true,
        description: "全小写英文 URL 标识",
      },
      {
        name: "description",
        type: "string",
        required: true,
        description: "不超过50字的中文摘要",
      },
      { name: "tags", type: "array", itemType: "string", required: false },
      { name: "draft", type: "boolean", required: false },
      { name: "heroImage", type: "image", required: false },
    ];

    const note: NoteContext = {
      filePath: "Blog/Astro 指南.md",
      fileName: "Astro 指南",
      rawContent: "# Astro 指南\n\n内容正文。",
      body: "# Astro 指南\n\n内容正文。",
      frontmatter: {},
    };

    const result = await client.generateFrontmatter({
      collectionName: "blog",
      fields,
      note,
      currentValues: {},
    });

    expect(capturedBody.reasoning_effort).toBe("high");
    expect(capturedBody.model).toBe("o3-mini");
    const messages = capturedBody.messages as Array<{ role: string; content: string }>;
    expect(messages[1].content).toContain("全小写英文 URL 标识");
    expect(messages[1].content).toContain("不超过50字的中文摘要");

    expect(result).toEqual({
      id: "astro-guide",
      description: "简短介绍 Astro 与 Obsidian 发布流程。",
      tags: ["astro", "obsidian"],
      draft: false,
    });
    expect(result.heroImage).toBeUndefined();
  });
});
