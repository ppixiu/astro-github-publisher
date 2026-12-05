import { describe, expect, it } from "vitest";
import {
  generateArticleSlug,
  isValidCleanSlug,
  resolveUniqueArticleSlug,
  sanitizeAttachmentFileName,
} from "../src/utils/slug";

describe("slug utilities", () => {
  it("generates clean ASCII slugs without spaces or special characters", () => {
    const slug = generateArticleSlug("Hello, World! Astro + Obsidian (2026)");
    expect(slug).toBe("hello-world-astro-obsidian-2026");
    expect(isValidCleanSlug(slug)).toBe(true);
  });

  it("preserves Chinese title characters by default and escapes spaces & special characters", () => {
    const slug1 = generateArticleSlug("我的第一篇 Obsidian 博客！（含：特殊字符 & 空格）");
    const slug2 = generateArticleSlug("我的第一篇 Obsidian 博客！（含：特殊字符 & 空格）");
    expect(slug1).toBe(slug2);
    expect(slug1).toBe("我的第一篇-obsidian-博客-含-特殊字符-空格");
    expect(isValidCleanSlug(slug1)).toBe(true);
    expect(slug1).not.toMatch(/[\s!！（）()：:&]/);
  });

  it("supports optional pinyin mode when explicitly enabled", () => {
    const slug = generateArticleSlug("我的第一篇 Obsidian 博客!", {
      slugMode: "pinyin",
    });
    expect(slug).toBe("wo-de-di-yi-pian-obsidian-bo-ke");
    expect(isValidCleanSlug(slug)).toBe(true);
  });

  it("rejects slugs with spaces or special characters in validation", () => {
    expect(isValidCleanSlug("valid-中文-slug-2026")).toBe(true);
    expect(isValidCleanSlug("has space")).toBe(false);
    expect(isValidCleanSlug("has!special")).toBe(false);
    expect(isValidCleanSlug("has/slash")).toBe(false);
    expect(isValidCleanSlug("-leading-dash")).toBe(false);
  });

  it("falls back to deterministic post-hash slug for symbol-only titles", () => {
    const slug = generateArticleSlug("🎉🚀✨");
    expect(slug).toMatch(/^post-[a-f0-9]{6}$/);
    expect(isValidCleanSlug(slug)).toBe(true);
  });

  it("overwrites when an existing folder has the exact same article title", () => {
    const existing = new Map<string, string | null>([
      ["my-note", "My Note"],
      ["other-note", "Other Note"],
    ]);

    const res = resolveUniqueArticleSlug("My Note", existing);
    expect(res).toEqual({ slug: "my-note", isOverwrite: true });
  });

  it("disambiguates uniquely when another article with a different title occupies the same slug", () => {
    const existing = new Map<string, string | null>([
      ["astro-指南", "Astro 指南"],
    ]);

    const res = resolveUniqueArticleSlug("Astro：指南！", existing);
    expect(res.isOverwrite).toBe(false);
    expect(res.slug).toMatch(/^astro-指南-[a-f0-9]{6}$/);
    expect(isValidCleanSlug(res.slug)).toBe(true);
  });

  it("sanitizes attachment filenames preserving original characters and preventing duplicates", () => {
    const used = new Set<string>(["index.md"]);
    const f1 = sanitizeAttachmentFileName("屏幕截图 2026-12-05 (1).PNG", used);
    const f2 = sanitizeAttachmentFileName("屏幕截图 2026-12-05 (1).png", used);
    expect(f1).toBe("屏幕截图-2026-12-05-1.png");
    expect(f2).toBe("屏幕截图-2026-12-05-1-2.png");
    expect(f1).not.toMatch(/\s/);
  });
});
