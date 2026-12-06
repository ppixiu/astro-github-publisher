export type LanguageSetting = "auto" | "zh" | "en";
export type ResolvedLocale = "zh" | "en";

export type SchemaFieldType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "array"
  | "enum"
  | "image"
  | "object"
  | "unknown";

export interface AstroSchemaField {
  name: string;
  type: SchemaFieldType;
  required: boolean;
  defaultValue?: unknown;
  enumValues?: string[];
  itemType?: SchemaFieldType;
  description?: string;
}

export interface AstroCollectionDef {
  name: string;
  directory: string;
  loaderType: "legacy" | "glob" | "custom";
  pattern?: string;
  fields: AstroSchemaField[];
}

export interface AstroRepoConfig {
  isAstroRepo: boolean;
  astroConfigPath?: string;
  contentConfigPath?: string;
  collections: AstroCollectionDef[];
  detectedAt: number;
  warnings: string[];
}

export type AutoFillSourceType =
  | "frontmatter"
  | "noteTitle"
  | "fileName"
  | "folderName"
  | "pinyinSlug"
  | "titleSlug"
  | "shortHash"
  | "currentDate"
  | "fileCreatedDate"
  | "fileModifiedDate"
  | "excerpt"
  | "firstImage"
  | "inlineTags"
  | "wordCount"
  | "readingTime"
  | "static"
  | "template";

export interface AutoFillRule {
  id: string;
  collectionName: string; // "*" applies to all collections
  targetField: string;
  sourceType: AutoFillSourceType;
  sourceValue: string;
  overwriteExisting: boolean;
  enabled: boolean;
}

export interface PublishOptions {
  preserveExtraFrontmatter: boolean;
  preferRemoteFrontmatter: boolean;
  cleanupStaleAttachments: boolean;
  calloutMode: "blockquote" | "gfm-alert" | "keep";
  wikilinkMode: "text" | "strip";
  slugMode: "preserve" | "pinyin";
  includeHashSuffix: boolean;
  commitMessageTemplate: string;
}

export interface GitHubSettings {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

export interface PublishedRecord {
  notePath: string;
  collectionName: string;
  targetDir: string;
  slug: string;
  title: string;
  lastPublishedAt: number;
  commitSha: string;
}

export type ReasoningEffort = "none" | "low" | "medium" | "high";

export interface AISettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  availableModels: string[];
  reasoningEffort: ReasoningEffort;
}

export interface PluginSettings {
  language: LanguageSetting;
  github: GitHubSettings;
  ai: AISettings;
  selectedCollection: string;
  directoryOverrides: Record<string, string>;
  fieldDescriptions: Record<string, Record<string, string>>;
  repoConfig: AstroRepoConfig | null;
  autoFillRules: AutoFillRule[];
  publishOptions: PublishOptions;
  publishedHistory: Record<string, PublishedRecord>;
}

export type FieldFillSource =
  | "remote-existing"
  | "rule"
  | "frontmatter-exact"
  | "frontmatter-alias"
  | "smart-inference"
  | "schema-default"
  | "ai"
  | "manual"
  | "missing";

export interface ResolvedFieldValue {
  field: AstroSchemaField;
  value: unknown;
  source: FieldFillSource;
  sourceDetail?: string;
  valid: boolean;
  validationError?: string;
}

export interface NoteContext {
  filePath: string;
  fileName: string; // without .md
  rawContent: string;
  body: string;
  frontmatter: Record<string, unknown>;
  createdAt?: number;
  modifiedAt?: number;
}

export interface AttachmentAsset {
  originalRef: string;
  vaultPath: string;
  sanitizedFileName: string;
  relativeRepoRef: string; // e.g. "./cover-image.png"
  data: Uint8Array;
}

export interface ConvertedMarkdownResult {
  markdown: string; // full markdown with YAML frontmatter + Astro-compatible body
  body: string;
  frontmatter: Record<string, unknown>;
  attachments: AttachmentAsset[];
  warnings: string[];
}

export type RemoteArticleEntryKind = "folder" | "file";

export interface RemoteArticleAttachment {
  name: string;
  path: string;
  sha: string;
  size?: number;
}

export interface RemoteArticleSummary {
  slug: string;
  kind: RemoteArticleEntryKind;
  folderPath?: string;
  markdownPath: string;
  markdownFileName: string;
  sha: string;
  title: string;
  frontmatter: Record<string, unknown>;
  body: string;
  rawContent: string;
  htmlUrl: string;
  attachments?: RemoteArticleAttachment[];
}

export interface ExistingRemoteArticleInfo {
  slug: string;
  title: string | null;
  frontmatter: Record<string, unknown>;
  markdownPath: string;
  kind: RemoteArticleEntryKind;
}
