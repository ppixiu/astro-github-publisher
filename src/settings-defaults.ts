import type { AutoFillRule, PluginSettings } from "./types";

export const DEFAULT_AUTO_FILL_RULES: AutoFillRule[] = [
  {
    id: "default-title",
    collectionName: "*",
    targetField: "title",
    sourceType: "noteTitle",
    sourceValue: "",
    overwriteExisting: false,
    enabled: true,
  },
  {
    id: "default-pubDate",
    collectionName: "*",
    targetField: "pubDate",
    sourceType: "fileCreatedDate",
    sourceValue: "YYYY-MM-DD",
    overwriteExisting: false,
    enabled: true,
  },
  {
    id: "default-updatedDate",
    collectionName: "*",
    targetField: "updatedDate",
    sourceType: "currentDate",
    sourceValue: "YYYY-MM-DD",
    overwriteExisting: true,
    enabled: true,
  },
  {
    id: "default-description",
    collectionName: "*",
    targetField: "description",
    sourceType: "excerpt",
    sourceValue: "160",
    overwriteExisting: false,
    enabled: true,
  },
];

export const DEFAULT_SETTINGS: PluginSettings = {
  language: "auto",
  github: {
    token: "",
    owner: "",
    repo: "",
    branch: "main",
  },
  ai: {
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "",
    availableModels: [],
    reasoningEffort: "none",
  },
  selectedCollection: "",
  directoryOverrides: {},
  fieldDescriptions: {},
  repoConfig: null,
  autoFillRules: DEFAULT_AUTO_FILL_RULES,
  publishOptions: {
    preserveExtraFrontmatter: false,
    preferRemoteFrontmatter: true,
    cleanupStaleAttachments: true,
    calloutMode: "blockquote",
    wikilinkMode: "text",
    slugMode: "preserve",
    includeHashSuffix: false,
    commitMessageTemplate: "publish: {{collection}}/{{slug}} ({{title}})",
  },
  publishedHistory: {},
};
