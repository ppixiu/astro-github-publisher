import { DEFAULT_AUTO_FILL_RULES, DEFAULT_SETTINGS } from "./settings-defaults";
import type {
  AstroRepoConfig,
  AutoFillRule,
  AutoFillSourceType,
  LanguageSetting,
  PluginSettings,
  PublishedRecord,
  ReasoningEffort,
} from "./types";

export const SETTINGS_EXPORT_PLUGIN_ID = "astro-github-publisher";
export const SETTINGS_EXPORT_VERSION = 1;

export interface SettingsExportOptions {
  includeSecrets?: boolean;
  includeHistory?: boolean;
  exportedAt?: string;
}

export interface SettingsExportEnvelope {
  pluginId: typeof SETTINGS_EXPORT_PLUGIN_ID;
  exportVersion: number;
  exportedAt: string;
  includesSecrets: boolean;
  includesHistory: boolean;
  settings: Partial<PluginSettings>;
}

export interface SettingsImportSummary {
  rulesCount: number;
  directoryOverridesCount: number;
  hasRepoConfig: boolean;
  importedSecrets: boolean;
  importedHistoryCount: number;
}

const VALID_LANGUAGES = new Set<LanguageSetting>(["auto", "zh", "en"]);
const VALID_REASONING = new Set<ReasoningEffort>(["none", "low", "medium", "high"]);
const VALID_CALLOUT_MODES = new Set(["blockquote", "gfm-alert", "keep"]);
const VALID_WIKILINK_MODES = new Set(["text", "strip"]);
const VALID_SLUG_MODES = new Set(["preserve", "pinyin"]);
const VALID_SOURCE_TYPES = new Set<AutoFillSourceType>([
  "frontmatter",
  "noteTitle",
  "fileName",
  "folderName",
  "pinyinSlug",
  "titleSlug",
  "shortHash",
  "currentDate",
  "fileCreatedDate",
  "fileModifiedDate",
  "excerpt",
  "firstImage",
  "inlineTags",
  "wordCount",
  "readingTime",
  "static",
  "template",
]);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function isUnknownArray(val: unknown): val is unknown[] {
  return Array.isArray(val);
}

function clonePluginSettings(settings: PluginSettings): PluginSettings {
  return {
    ...settings,
    github: { ...settings.github },
    ai: {
      ...settings.ai,
      availableModels: [...settings.ai.availableModels],
    },
    directoryOverrides: { ...settings.directoryOverrides },
    fieldDescriptions: sanitizeFieldDescriptions(settings.fieldDescriptions),
    repoConfig: settings.repoConfig
      ? {
          ...settings.repoConfig,
          warnings: [...settings.repoConfig.warnings],
          collections: settings.repoConfig.collections.map((col) => ({
            ...col,
            fields: col.fields.map((f) => ({
              ...f,
              enumValues: f.enumValues ? [...f.enumValues] : undefined,
            })),
          })),
        }
      : null,
    autoFillRules: settings.autoFillRules.map((r) => ({ ...r })),
    publishOptions: { ...settings.publishOptions },
    publishedHistory: Object.fromEntries(
      Object.entries(settings.publishedHistory).map(([k, v]) => [k, { ...v }])
    ),
  };
}

export function exportPluginSettings(
  settings: PluginSettings,
  options?: SettingsExportOptions
): SettingsExportEnvelope {
  const includeSecrets = Boolean(options?.includeSecrets);
  const includeHistory = Boolean(options?.includeHistory);

  const cloned = clonePluginSettings(settings);
  if (!includeSecrets) {
    cloned.github.token = "";
    cloned.ai.apiKey = "";
  }
  if (!includeHistory) {
    cloned.publishedHistory = {};
  }

  return {
    pluginId: SETTINGS_EXPORT_PLUGIN_ID,
    exportVersion: SETTINGS_EXPORT_VERSION,
    exportedAt: options?.exportedAt ?? new Date().toISOString(),
    includesSecrets: includeSecrets,
    includesHistory: includeHistory,
    settings: cloned,
  };
}

export function stringifyPluginSettingsExport(
  settings: PluginSettings,
  options?: SettingsExportOptions
): string {
  return JSON.stringify(exportPluginSettings(settings, options), null, 2);
}

function sanitizeStringRecord(raw: unknown): Record<string, string> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeFieldDescriptions(
  raw: unknown
): Record<string, Record<string, string>> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, Record<string, string>> = {};
  for (const [colName, fieldsObj] of Object.entries(raw)) {
    if (isPlainObject(fieldsObj)) {
      out[colName] = sanitizeStringRecord(fieldsObj);
    }
  }
  return out;
}

function sanitizeAutoFillRules(raw: unknown, fallback: AutoFillRule[]): AutoFillRule[] {
  if (!isUnknownArray(raw)) {
    return fallback.map((r) => ({ ...r }));
  }
  const rules: AutoFillRule[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isPlainObject(item)) continue;
    const sourceType = String(item.sourceType ?? "") as AutoFillSourceType;
    if (!VALID_SOURCE_TYPES.has(sourceType)) continue;
    rules.push({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `imported-${i + 1}`,
      collectionName:
        typeof item.collectionName === "string" && item.collectionName.trim()
          ? item.collectionName.trim()
          : "*",
      targetField: typeof item.targetField === "string" ? item.targetField.trim() : "",
      sourceType,
      sourceValue: typeof item.sourceValue === "string" ? item.sourceValue : "",
      overwriteExisting: Boolean(item.overwriteExisting),
      enabled: item.enabled === undefined ? true : Boolean(item.enabled),
    });
  }
  return rules;
}

function sanitizePublishedHistory(raw: unknown): Record<string, PublishedRecord> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, PublishedRecord> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isPlainObject(v)) continue;
    if (typeof v.notePath !== "string" || typeof v.slug !== "string") continue;
    out[k] = {
      notePath: v.notePath,
      collectionName: typeof v.collectionName === "string" ? v.collectionName : "",
      targetDir: typeof v.targetDir === "string" ? v.targetDir : "",
      slug: v.slug,
      title: typeof v.title === "string" ? v.title : v.slug,
      lastPublishedAt:
        typeof v.lastPublishedAt === "number" ? v.lastPublishedAt : Date.now(),
      commitSha: typeof v.commitSha === "string" ? v.commitSha : "",
    };
  }
  return out;
}

export function parseAndMergeImportedSettings(
  rawJson: string,
  currentSettings: PluginSettings
): { settings: PluginSettings; summary: SettingsImportSummary } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    throw new Error("Invalid JSON format.");
  }

  if (!isPlainObject(parsed)) {
    throw new Error("Configuration JSON must be an object.");
  }

  let payload: Record<string, unknown>;
  if ("pluginId" in parsed || "exportVersion" in parsed) {
    if (
      parsed.pluginId !== undefined &&
      parsed.pluginId !== SETTINGS_EXPORT_PLUGIN_ID
    ) {
      throw new Error(`Unsupported pluginId: "${String(parsed.pluginId)}".`);
    }
    if (!isPlainObject(parsed.settings)) {
      throw new Error("Missing valid 'settings' object in configuration file.");
    }
    payload = parsed.settings;
  } else {
    const knownKeys = ["github", "ai", "publishOptions", "autoFillRules", "language"];
    if (!knownKeys.some((k) => k in parsed)) {
      throw new Error("Unrecognized configuration format.");
    }
    payload = parsed;
  }

  const rawGh = isPlainObject(payload.github) ? payload.github : {};
  const rawAi = isPlainObject(payload.ai) ? payload.ai : {};
  const rawPub = isPlainObject(payload.publishOptions) ? payload.publishOptions : {};

  const importedToken = typeof rawGh.token === "string" ? rawGh.token.trim() : "";
  const importedApiKey = typeof rawAi.apiKey === "string" ? rawAi.apiKey.trim() : "";

  const langCandidate = String(payload.language ?? currentSettings.language) as LanguageSetting;
  const reasoningCandidate = String(
    rawAi.reasoningEffort ?? currentSettings.ai.reasoningEffort
  ) as ReasoningEffort;
  const calloutCandidate = String(
    rawPub.calloutMode ?? DEFAULT_SETTINGS.publishOptions.calloutMode
  );
  const wikilinkCandidate = String(
    rawPub.wikilinkMode ?? DEFAULT_SETTINGS.publishOptions.wikilinkMode
  );
  const slugCandidate = String(
    rawPub.slugMode ?? DEFAULT_SETTINGS.publishOptions.slugMode
  );

  const directoryOverrides =
    payload.directoryOverrides !== undefined
      ? sanitizeStringRecord(payload.directoryOverrides)
      : { ...currentSettings.directoryOverrides };

  const fieldDescriptions: Record<string, Record<string, string>> =
    payload.fieldDescriptions !== undefined
      ? sanitizeFieldDescriptions(payload.fieldDescriptions)
      : sanitizeFieldDescriptions(currentSettings.fieldDescriptions);

  const autoFillRules: AutoFillRule[] =
    payload.autoFillRules !== undefined
      ? sanitizeAutoFillRules(payload.autoFillRules, DEFAULT_AUTO_FILL_RULES)
      : currentSettings.autoFillRules.map((r) => ({ ...r }));

  const importedHistory = sanitizePublishedHistory(payload.publishedHistory);
  const importedHistoryCount = Object.keys(importedHistory).length;

  const repoConfig: AstroRepoConfig | null =
    isPlainObject(payload.repoConfig) && isUnknownArray(payload.repoConfig.collections)
      ? ({
          isAstroRepo: Boolean(payload.repoConfig.isAstroRepo),
          astroConfigPath:
            typeof payload.repoConfig.astroConfigPath === "string"
              ? payload.repoConfig.astroConfigPath
              : undefined,
          contentConfigPath:
            typeof payload.repoConfig.contentConfigPath === "string"
              ? payload.repoConfig.contentConfigPath
              : undefined,
          collections: payload.repoConfig.collections as AstroRepoConfig["collections"],
          detectedAt:
            typeof payload.repoConfig.detectedAt === "number"
              ? payload.repoConfig.detectedAt
              : Date.now(),
          warnings: isUnknownArray(payload.repoConfig.warnings)
            ? payload.repoConfig.warnings.filter((w): w is string => typeof w === "string")
            : [],
        } satisfies AstroRepoConfig)
      : payload.repoConfig === null
        ? null
        : currentSettings.repoConfig;

  const merged: PluginSettings = {
    language: VALID_LANGUAGES.has(langCandidate) ? langCandidate : currentSettings.language,
    github: {
      token: importedToken || currentSettings.github.token,
      owner: typeof rawGh.owner === "string" ? rawGh.owner.trim() : currentSettings.github.owner,
      repo: typeof rawGh.repo === "string" ? rawGh.repo.trim() : currentSettings.github.repo,
      branch:
        typeof rawGh.branch === "string" ? rawGh.branch.trim() : currentSettings.github.branch,
    },
    ai: {
      baseUrl: typeof rawAi.baseUrl === "string" ? rawAi.baseUrl.trim() : currentSettings.ai.baseUrl,
      apiKey: importedApiKey || currentSettings.ai.apiKey,
      model: typeof rawAi.model === "string" ? rawAi.model.trim() : currentSettings.ai.model,
      availableModels: isUnknownArray(rawAi.availableModels)
        ? rawAi.availableModels.filter((m): m is string => typeof m === "string")
        : [...currentSettings.ai.availableModels],
      reasoningEffort: VALID_REASONING.has(reasoningCandidate)
        ? reasoningCandidate
        : currentSettings.ai.reasoningEffort,
    },
    selectedCollection:
      typeof payload.selectedCollection === "string"
        ? payload.selectedCollection
        : currentSettings.selectedCollection,
    directoryOverrides,
    fieldDescriptions,
    repoConfig,
    autoFillRules,
    publishOptions: {
      preserveExtraFrontmatter:
        rawPub.preserveExtraFrontmatter !== undefined
          ? Boolean(rawPub.preserveExtraFrontmatter)
          : currentSettings.publishOptions.preserveExtraFrontmatter,
      preferRemoteFrontmatter:
        rawPub.preferRemoteFrontmatter !== undefined
          ? Boolean(rawPub.preferRemoteFrontmatter)
          : currentSettings.publishOptions.preferRemoteFrontmatter,
      cleanupStaleAttachments:
        rawPub.cleanupStaleAttachments !== undefined
          ? Boolean(rawPub.cleanupStaleAttachments)
          : currentSettings.publishOptions.cleanupStaleAttachments,
      calloutMode: VALID_CALLOUT_MODES.has(calloutCandidate)
        ? (calloutCandidate as PluginSettings["publishOptions"]["calloutMode"])
        : currentSettings.publishOptions.calloutMode,
      wikilinkMode: VALID_WIKILINK_MODES.has(wikilinkCandidate)
        ? (wikilinkCandidate as PluginSettings["publishOptions"]["wikilinkMode"])
        : currentSettings.publishOptions.wikilinkMode,
      slugMode: VALID_SLUG_MODES.has(slugCandidate)
        ? (slugCandidate as PluginSettings["publishOptions"]["slugMode"])
        : currentSettings.publishOptions.slugMode,
      includeHashSuffix:
        rawPub.includeHashSuffix !== undefined
          ? Boolean(rawPub.includeHashSuffix)
          : currentSettings.publishOptions.includeHashSuffix,
      commitMessageTemplate:
        typeof rawPub.commitMessageTemplate === "string" && rawPub.commitMessageTemplate.trim()
          ? rawPub.commitMessageTemplate
          : currentSettings.publishOptions.commitMessageTemplate,
    },
    publishedHistory:
      importedHistoryCount > 0
        ? { ...currentSettings.publishedHistory, ...importedHistory }
        : { ...currentSettings.publishedHistory },
  };

  return {
    settings: merged,
    summary: {
      rulesCount: merged.autoFillRules.length,
      directoryOverridesCount: Object.keys(merged.directoryOverrides).length,
      hasRepoConfig: Boolean(merged.repoConfig),
      importedSecrets: Boolean(importedToken || importedApiKey),
      importedHistoryCount,
    },
  };
}
