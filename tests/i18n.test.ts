import { describe, expect, it } from "vitest";
import { getLocaleStrings, resolveLocale } from "../src/i18n";

describe("i18n localization", () => {
  it("resolves locale automatically from Obsidian app language", () => {
    expect(resolveLocale("auto", "zh-CN")).toBe("zh");
    expect(resolveLocale("auto", "zh")).toBe("zh");
    expect(resolveLocale("auto", "zh-TW")).toBe("zh");
    expect(resolveLocale("auto", "en")).toBe("en");
    expect(resolveLocale("auto", "fr")).toBe("en");
  });

  it("respects explicit language override over Obsidian app language", () => {
    expect(resolveLocale("zh", "en")).toBe("zh");
    expect(resolveLocale("en", "zh-CN")).toBe("en");
  });

  it("provides distinct localized Ctrl+P command names and full string sets", () => {
    const zh = getLocaleStrings("zh", "en");
    const en = getLocaleStrings("en", "zh-CN");

    expect(zh.commandPublishNote).toBe("发布当前文章到 Astro GitHub");
    expect(zh.commandRefreshConfig).toBe("识别 / 刷新 Astro 仓库配置");
    expect(en.commandPublishNote).toBe("Publish current note to Astro GitHub");
    expect(en.commandRefreshConfig).toBe("Detect / refresh Astro repository config");

    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  });
});
