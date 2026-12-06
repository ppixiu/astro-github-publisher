import { describe, expect, it } from "vitest";
import {
  exportPluginSettings,
  parseAndMergeImportedSettings,
  SETTINGS_EXPORT_PLUGIN_ID,
  SETTINGS_EXPORT_VERSION,
  stringifyPluginSettingsExport,
} from "../src/settings-backup";
import { DEFAULT_SETTINGS } from "../src/settings-defaults";
import type { PluginSettings } from "../src/types";

describe("settings backup export and import", () => {
  const sampleSettings: PluginSettings = {
    ...DEFAULT_SETTINGS,
    language: "zh",
    github: {
      token: "ghp_secret_token",
      owner: "octocat",
      repo: "my-astro",
      branch: "main",
    },
    ai: {
      baseUrl: "https://api.example.com/v1",
      apiKey: "sk-secret-key",
      model: "gpt-4o-mini",
      availableModels: ["gpt-4o-mini"],
      reasoningEffort: "low",
    },
    directoryOverrides: { blog: "src/posts" },
    publishedHistory: {
      "blog::Notes/A.md": {
        notePath: "Notes/A.md",
        collectionName: "blog",
        targetDir: "src/posts",
        slug: "a",
        title: "A",
        lastPublishedAt: 1000,
        commitSha: "abc",
      },
    },
  };

  it("strips secrets and history by default when exporting", () => {
    const exported = exportPluginSettings(sampleSettings);
    expect(exported.pluginId).toBe(SETTINGS_EXPORT_PLUGIN_ID);
    expect(exported.exportVersion).toBe(SETTINGS_EXPORT_VERSION);
    expect(exported.includesSecrets).toBe(false);
    expect(exported.includesHistory).toBe(false);
    expect(exported.settings.github?.token).toBe("");
    expect(exported.settings.ai?.apiKey).toBe("");
    expect(exported.settings.publishedHistory).toEqual({});
    expect(exported.settings.github?.owner).toBe("octocat");
  });

  it("preserves existing local secrets when importing sanitized export", () => {
    const json = stringifyPluginSettingsExport(sampleSettings, {
      includeSecrets: false,
      includeHistory: false,
    });

    const currentLocal: PluginSettings = {
      ...DEFAULT_SETTINGS,
      github: { token: "local-gh-token", owner: "old", repo: "old", branch: "main" },
      ai: { ...DEFAULT_SETTINGS.ai, apiKey: "local-ai-key" },
    };

    const { settings, summary } = parseAndMergeImportedSettings(json, currentLocal);
    expect(settings.github.token).toBe("local-gh-token");
    expect(settings.ai.apiKey).toBe("local-ai-key");
    expect(settings.github.owner).toBe("octocat");
    expect(settings.directoryOverrides).toEqual({ blog: "src/posts" });
    expect(summary.importedSecrets).toBe(false);
    expect(summary.directoryOverridesCount).toBe(1);
  });

  it("supports importing with secrets and raw data.json format, and rejects wrong pluginId", () => {
    const withSecretsJson = stringifyPluginSettingsExport(sampleSettings, {
      includeSecrets: true,
      includeHistory: true,
    });
    const { settings, summary } = parseAndMergeImportedSettings(withSecretsJson, DEFAULT_SETTINGS);
    expect(settings.github.token).toBe("ghp_secret_token");
    expect(settings.ai.apiKey).toBe("sk-secret-key");
    expect(summary.importedSecrets).toBe(true);
    expect(summary.importedHistoryCount).toBe(1);

    const rawDataJson = JSON.stringify({
      language: "en",
      publishOptions: { slugMode: "pinyin", preferRemoteFrontmatter: false },
    });
    const rawResult = parseAndMergeImportedSettings(rawDataJson, DEFAULT_SETTINGS);
    expect(rawResult.settings.language).toBe("en");
    expect(rawResult.settings.publishOptions.slugMode).toBe("pinyin");
    expect(rawResult.settings.publishOptions.preferRemoteFrontmatter).toBe(false);

    expect(() =>
      parseAndMergeImportedSettings(
        JSON.stringify({ pluginId: "other-plugin", settings: {} }),
        DEFAULT_SETTINGS
      )
    ).toThrow(/Unsupported pluginId/);
  });
});
