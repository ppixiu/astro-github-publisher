import { describe, expect, it } from "vitest";
import {
  applyCustomFieldDescriptions,
  resolveFrontmatterFields,
  splitFrontmatterAndBody,
} from "../src/frontmatter/smart-mapper";
import type { AstroSchemaField, AutoFillRule, NoteContext } from "../src/types";

describe("smart frontmatter mapper", () => {
  const schema: AstroSchemaField[] = [
    { name: "title", type: "string", required: true },
    { name: "pubDate", type: "date", required: true },
    { name: "description", type: "string", required: true },
    { name: "tags", type: "array", itemType: "string", required: false, defaultValue: [] },
    { name: "heroImage", type: "image", required: false },
    { name: "draft", type: "boolean", required: false },
    { name: "author", type: "string", required: true },
  ];

  it("matches aliases, runs auto-fill rules, infers missing fields, and validates required fields", () => {
    const raw = `---
date: 2026-11-01
tag: astro, obsidian
draft: "false"
---

# Custom Heading

This is the first paragraph introducing the article clearly.

![[cover-photo.png]]
`;
    const { frontmatter, body } = splitFrontmatterAndBody(raw);
    const note: NoteContext = {
      filePath: "Notes/Test Note.md",
      fileName: "Test Note",
      rawContent: raw,
      body,
      frontmatter,
      createdAt: Date.UTC(2026, 10, 1),
      modifiedAt: Date.UTC(2026, 11, 5),
    };

    const rules: AutoFillRule[] = [
      {
        id: "r1",
        collectionName: "blog",
        targetField: "author",
        sourceType: "static",
        sourceValue: "Alice",
        overwriteExisting: false,
        enabled: true,
      },
    ];

    const resolved = resolveFrontmatterFields(schema, "blog", note, rules);
    const byName = Object.fromEntries(resolved.map((r) => [r.field.name, r]));

    expect(byName.title.value).toBe("Custom Heading");
    expect(byName.title.source).toBe("smart-inference");

    expect(byName.pubDate.value).toBe("2026-11-01");
    expect(byName.pubDate.source).toBe("frontmatter-alias");

    expect(byName.description.value).toBe(
      "This is the first paragraph introducing the article clearly."
    );
    expect(byName.description.source).toBe("smart-inference");

    expect(byName.tags.value).toEqual(["astro", "obsidian"]);
    expect(byName.tags.source).toBe("frontmatter-alias");

    expect(byName.heroImage.value).toBe("cover-photo.png");
    expect(byName.heroImage.source).toBe("smart-inference");

    expect(byName.draft.value).toBe(false);
    expect(byName.draft.source).toBe("frontmatter-exact");

    expect(byName.author.value).toBe("Alice");
    expect(byName.author.source).toBe("rule");
    expect(resolved.every((r) => r.valid)).toBe(true);
  });

  it("marks missing required fields as invalid", () => {
    const note: NoteContext = {
      filePath: "Empty.md",
      fileName: "Empty",
      rawContent: "",
      body: "",
      frontmatter: {},
    };
    const resolved = resolveFrontmatterFields(
      [{ name: "author", type: "string", required: true }],
      "blog",
      note,
      []
    );
    expect(resolved[0].valid).toBe(false);
    expect(resolved[0].source).toBe("missing");
  });

  it("supports pinyinSlug, folderName, wordCount, readingTime, inlineTags, and template rules", () => {
    const note: NoteContext = {
      filePath: "Tech/Astro/我的第一篇 Astro 博客.md",
      fileName: "我的第一篇 Astro 博客",
      rawContent: "",
      body: "这里介绍 #Astro 和 #Obsidian 发布流程，一共包含若干汉字与单词。",
      frontmatter: {},
    };

    const schema: AstroSchemaField[] = [
      { name: "id", type: "string", required: true },
      { name: "category", type: "string", required: false },
      { name: "tags", type: "array", itemType: "string", required: false },
      { name: "wordCount", type: "number", required: false },
      { name: "readingTime", type: "number", required: false },
      { name: "permalink", type: "string", required: false },
    ];

    const rules: AutoFillRule[] = [
      {
        id: "r-id",
        collectionName: "blog",
        targetField: "id",
        sourceType: "pinyinSlug",
        sourceValue: "",
        overwriteExisting: false,
        enabled: true,
      },
      {
        id: "r-cat",
        collectionName: "blog",
        targetField: "category",
        sourceType: "folderName",
        sourceValue: "",
        overwriteExisting: false,
        enabled: true,
      },
      {
        id: "r-tags",
        collectionName: "blog",
        targetField: "tags",
        sourceType: "inlineTags",
        sourceValue: "",
        overwriteExisting: false,
        enabled: true,
      },
      {
        id: "r-words",
        collectionName: "blog",
        targetField: "wordCount",
        sourceType: "wordCount",
        sourceValue: "",
        overwriteExisting: false,
        enabled: true,
      },
      {
        id: "r-read",
        collectionName: "blog",
        targetField: "readingTime",
        sourceType: "readingTime",
        sourceValue: "300",
        overwriteExisting: false,
        enabled: true,
      },
      {
        id: "r-link",
        collectionName: "blog",
        targetField: "permalink",
        sourceType: "template",
        sourceValue: "/{{folder}}/{{pinyinSlug}}",
        overwriteExisting: false,
        enabled: true,
      },
    ];

    const resolved = resolveFrontmatterFields(schema, "blog", note, rules);
    const byName = Object.fromEntries(resolved.map((r) => [r.field.name, r]));

    expect(byName.id.value).toBe("wo-de-di-yi-pian-astro-bo-ke");
    expect(byName.category.value).toBe("Astro");
    expect(byName.tags.value).toEqual(["Astro", "Obsidian"]);
    expect(typeof byName.wordCount.value).toBe("number");
    expect(Number(byName.wordCount.value)).toBeGreaterThan(10);
    expect(byName.readingTime.value).toBe(1);
    expect(byName.permalink.value).toBe("/Astro/wo-de-di-yi-pian-astro-bo-ke");

    const described = applyCustomFieldDescriptions(schema, "blog", {
      blog: { id: "URL 友好拼音 ID" },
    });
    expect(described[0].description).toBe("URL 友好拼音 ID");
  });

  it("prioritizes remote frontmatter over local frontmatter, overwrite rules, and inference", () => {
    const note: NoteContext = {
      filePath: "Notes/Local.md",
      fileName: "Local",
      rawContent: "",
      body: "Local body paragraph.",
      frontmatter: {
        title: "Local Title",
        pubDate: "2026-12-06",
        description: "Local description",
        tags: ["local-tag"],
      },
      createdAt: Date.UTC(2026, 11, 6),
      modifiedAt: Date.UTC(2026, 11, 6),
    };

    const rules: AutoFillRule[] = [
      {
        id: "r-desc",
        collectionName: "*",
        targetField: "description",
        sourceType: "excerpt",
        sourceValue: "100",
        overwriteExisting: true,
        enabled: true,
      },
      {
        id: "r-author",
        collectionName: "*",
        targetField: "author",
        sourceType: "static",
        sourceValue: "LocalAuthor",
        overwriteExisting: false,
        enabled: true,
      },
    ];

    const remoteFrontmatter = {
      title: "Remote Canonical Title",
      pubDate: "2026-01-15",
      description: "Remote description",
      tags: ["remote", "astro"],
    };

    const resolved = resolveFrontmatterFields(schema, "blog", note, rules, remoteFrontmatter);
    const byName = Object.fromEntries(resolved.map((r) => [r.field.name, r]));

    expect(byName.title.value).toBe("Remote Canonical Title");
    expect(byName.title.source).toBe("remote-existing");
    expect(byName.pubDate.value).toBe("2026-01-15");
    expect(byName.pubDate.source).toBe("remote-existing");
    expect(byName.description.value).toBe("Remote description");
    expect(byName.description.source).toBe("remote-existing");
    expect(byName.tags.value).toEqual(["remote", "astro"]);
    expect(byName.tags.source).toBe("remote-existing");
    // Missing in remote frontmatter -> falls back to rule
    expect(byName.author.value).toBe("LocalAuthor");
    expect(byName.author.source).toBe("rule");
  });
});
