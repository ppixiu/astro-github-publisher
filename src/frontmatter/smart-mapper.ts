import { parse as parseYaml } from "yaml";
import { generateArticleSlug, shortHash, slugifyText } from "../utils/slug";
import type {
  AstroSchemaField,
  AutoFillRule,
  FieldFillSource,
  NoteContext,
  ResolvedFieldValue,
} from "../types";

const FIELD_ALIAS_GROUPS: string[][] = [
  ["title", "name", "heading", "subject"],
  [
    "pubDate",
    "publishedAt",
    "publishDate",
    "publishedDate",
    "pub_date",
    "published",
    "date",
    "created",
    "createdAt",
    "created_at",
  ],
  [
    "updatedDate",
    "updatedAt",
    "updateDate",
    "updated_at",
    "updated",
    "modified",
    "modifiedAt",
    "lastmod",
  ],
  ["description", "desc", "summary", "excerpt", "abstract", "subtitle", "tldr"],
  ["tags", "tag", "keywords", "topics"],
  ["categories", "category", "series"],
  ["draft", "isDraft", "wip", "unpublished"],
  [
    "heroImage",
    "cover",
    "coverImage",
    "cover_image",
    "image",
    "banner",
    "thumbnail",
    "featuredImage",
  ],
  ["author", "authors", "writer", "creator"],
  ["slug", "permalink"],
];

/**
 * Split raw markdown into YAML frontmatter object + body text.
 */
export function splitFrontmatterAndBody(rawContent: string): {
  frontmatter: Record<string, unknown>;
  body: string;
} {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    // Handle empty frontmatter `---\n---`
    const emptyMatch = rawContent.match(/^---\r?\n---\r?\n?([\s\S]*)$/);
    if (emptyMatch) {
      return { frontmatter: {}, body: emptyMatch[1] ?? "" };
    }
    return { frontmatter: {}, body: rawContent };
  }

  let parsed: Record<string, unknown> = {};
  try {
    const res = parseYaml(match[1]) as unknown;
    if (res && typeof res === "object" && !Array.isArray(res)) {
      parsed = res as Record<string, unknown>;
    }
  } catch {
    parsed = {};
  }

  return { frontmatter: parsed, body: match[2] ?? "" };
}

export function formatDate(timestampOrDate: number | Date | string, format = "YYYY-MM-DD"): string {
  const date =
    timestampOrDate instanceof Date
      ? timestampOrDate
      : typeof timestampOrDate === "number"
        ? new Date(timestampOrDate)
        : new Date(timestampOrDate);

  if (Number.isNaN(date.getTime())) {
    return String(timestampOrDate);
  }

  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");

  if (format.toUpperCase() === "ISO") {
    return date.toISOString();
  }

  return format
    .replace(/YYYY/g, yyyy)
    .replace(/MM/g, mm)
    .replace(/DD/g, dd)
    .replace(/HH/g, hh)
    .replace(/mm/g, min)
    .replace(/ss/g, ss);
}

/**
 * Extract note title from frontmatter `title`, first H1 heading, or filename.
 */
export function extractNoteTitle(note: NoteContext): string {
  const fmTitle = note.frontmatter.title;
  if (typeof fmTitle === "string" && fmTitle.trim()) {
    return fmTitle.trim();
  }

  const h1Match = note.body.match(/^\s*#\s+(.+?)\s*$/m);
  if (h1Match && h1Match[1].trim()) {
    return h1Match[1].replace(/[*_`[\]]/g, "").trim();
  }

  return note.fileName;
}

/**
 * Extract a clean plain-text excerpt from the first non-heading, non-code paragraph.
 */
export function extractExcerpt(body: string, maxLength = 160): string {
  // Strip fenced code blocks and comments
  const cleaned = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/%%[\s\S]*?%%/g, "");

  const lines = cleaned.split(/\r?\n/);
  const paraLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (paraLines.length > 0) break;
      continue;
    }
    // Skip headings, images, horizontal rules, callout headers, blockquotes
    if (
      /^#{1,6}\s/.test(trimmed) ||
      /^!\[\[/.test(trimmed) ||
      /^!\[/.test(trimmed) ||
      /^[-*_]{3,}$/.test(trimmed) ||
      /^>\s*\[!/.test(trimmed)
    ) {
      if (paraLines.length > 0) break;
      continue;
    }
    paraLines.push(trimmed);
  }

  const text = paraLines
    .join(" ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~`==]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";
  if (text.length <= maxLength) return text;
  return text.slice(0, Math.max(0, maxLength - 3)).trimEnd() + "...";
}

/**
 * Extract the first image reference (`![[img.png]]` or `![alt](img.png)`) in the note body.
 */
export function extractFirstImageRef(body: string): string | undefined {
  const withoutCode = body.replace(/```[\s\S]*?```/g, "");
  const wikiMatch = withoutCode.match(/!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/);
  const mdMatch = withoutCode.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/);

  if (wikiMatch && mdMatch) {
    return (wikiMatch.index ?? 0) < (mdMatch.index ?? 0)
      ? wikiMatch[1].trim()
      : mdMatch[1].trim();
  }
  if (wikiMatch) return wikiMatch[1].trim();
  if (mdMatch) return mdMatch[1].trim();
  return undefined;
}

/**
 * Extract inline `#tag` values from markdown body (ignoring code blocks and headings).
 */
export function extractInlineTags(body: string): string[] {
  const withoutCode = body.replace(/```[\s\S]*?```/g, "").replace(/`[^`]+`/g, "");
  const tags = new Set<string>();
  const regex = /(?:^|\s)#([A-Za-z0-9_\-\u4e00-\u9fff/]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(withoutCode)) !== null) {
    const tag = match[1].trim();
    if (tag && !/^\d+$/.test(tag)) {
      tags.add(tag);
    }
  }
  return Array.from(tags);
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[-_\s]/g, "");
}

function findFrontmatterMatch(
  frontmatter: Record<string, unknown>,
  targetFieldName: string
): { value: unknown; source: "frontmatter-exact" | "frontmatter-alias"; matchedKey: string } | null {
  // 1. Exact match
  if (Object.prototype.hasOwnProperty.call(frontmatter, targetFieldName)) {
    const val = frontmatter[targetFieldName];
    if (val !== undefined && val !== null && val !== "") {
      return { value: val, source: "frontmatter-exact", matchedKey: targetFieldName };
    }
  }

  // 2. Case-insensitive / punctuation-insensitive match
  const normTarget = normalizeKey(targetFieldName);
  for (const [key, val] of Object.entries(frontmatter)) {
    if (
      normalizeKey(key) === normTarget &&
      val !== undefined &&
      val !== null &&
      val !== ""
    ) {
      return { value: val, source: "frontmatter-alias", matchedKey: key };
    }
  }

  // 3. Alias group match
  const group = FIELD_ALIAS_GROUPS.find((g) =>
    g.some((alias) => normalizeKey(alias) === normTarget)
  );
  if (group) {
    for (const alias of group) {
      const normAlias = normalizeKey(alias);
      for (const [key, val] of Object.entries(frontmatter)) {
        if (
          normalizeKey(key) === normAlias &&
          val !== undefined &&
          val !== null &&
          val !== ""
        ) {
          return { value: val, source: "frontmatter-alias", matchedKey: key };
        }
      }
    }
  }

  return null;
}

function extractFolderName(filePath: string): string {
  const parts = filePath.replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.length <= 1) return "";
  return parts[parts.length - 2];
}

function countBodyWords(body: string): number {
  const clean = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/%%[\s\S]*?%%/g, " ")
    .replace(/[#>*_[\]()!-]/g, " ");
  const cjkMatches = clean.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? [];
  const latinMatches = clean
    .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return cjkMatches.length + latinMatches.length;
}

function formatSlugRuleValue(
  title: string,
  mode: "pinyin" | "preserve",
  param: string
): string {
  const cleanParam = param.trim().toLowerCase();
  const includeHash = cleanParam === "hash" || cleanParam === "withhash";
  let slug = generateArticleSlug(title, {
    slugMode: mode,
    includeHashSuffix: includeHash,
  });

  const maxLen = /^\d+$/.test(cleanParam) ? Number(cleanParam) : 0;
  if (maxLen > 0 && slug.length > maxLen) {
    const sliced = slug.slice(0, maxLen).replace(/-+$/, "");
    const lastDash = sliced.lastIndexOf("-");
    slug = lastDash > Math.floor(maxLen / 2) ? sliced.slice(0, lastDash) : sliced;
  }
  return slug;
}

/**
 * Merge user-edited field descriptions from settings onto parsed Astro schema fields.
 */
export function applyCustomFieldDescriptions(
  fields: AstroSchemaField[],
  collectionName: string,
  fieldDescriptions?: Record<string, Record<string, string>>
): AstroSchemaField[] {
  const overrides = fieldDescriptions?.[collectionName];
  if (!overrides) return fields;
  return fields.map((f) => {
    const custom = overrides[f.name]?.trim();
    if (custom) {
      return { ...f, description: custom };
    }
    return f;
  });
}

function evaluateTemplate(template: string, note: NoteContext): string {
  const now = Date.now();
  const title = extractNoteTitle(note);
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_full, expr: string) => {
    if (expr === "noteTitle") return title;
    if (expr === "fileName") return note.fileName;
    if (expr === "folder") return extractFolderName(note.filePath);
    if (expr === "pinyinSlug") return generateArticleSlug(title, { slugMode: "pinyin" });
    if (expr === "titleSlug") return generateArticleSlug(title, { slugMode: "preserve" });
    if (expr === "hash") return shortHash(title || note.filePath);
    if (expr === "wordCount") return String(countBodyWords(note.body));
    if (expr === "readingTime") {
      return String(Math.max(1, Math.ceil(countBodyWords(note.body) / 300)));
    }
    if (expr.startsWith("date:")) {
      return formatDate(now, expr.slice(5).trim());
    }
    if (expr === "date") return formatDate(now, "YYYY-MM-DD");
    if (expr.startsWith("ctime:")) {
      return formatDate(note.createdAt ?? now, expr.slice(6).trim());
    }
    if (expr.startsWith("mtime:")) {
      return formatDate(note.modifiedAt ?? now, expr.slice(6).trim());
    }
    if (expr.startsWith("fm:")) {
      const key = expr.slice(3).trim();
      const val = note.frontmatter[key];
      return val !== undefined && val !== null ? String(val) : "";
    }
    if (expr.startsWith("excerpt:")) {
      const len = Number(expr.slice(8).trim()) || 160;
      return extractExcerpt(note.body, len);
    }
    if (expr === "excerpt") return extractExcerpt(note.body, 160);
    return "";
  });
}

function evaluateRule(rule: AutoFillRule, note: NoteContext): unknown {
  const now = Date.now();
  switch (rule.sourceType) {
    case "frontmatter": {
      const keys = rule.sourceValue
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      for (const key of keys) {
        const val = note.frontmatter[key];
        if (val !== undefined && val !== null && val !== "") {
          return val;
        }
      }
      return undefined;
    }
    case "noteTitle":
      return extractNoteTitle(note);
    case "fileName":
      return note.fileName;
    case "folderName": {
      const folder = extractFolderName(note.filePath);
      return folder || rule.sourceValue || undefined;
    }
    case "pinyinSlug":
      return formatSlugRuleValue(extractNoteTitle(note), "pinyin", rule.sourceValue);
    case "titleSlug":
      return formatSlugRuleValue(extractNoteTitle(note), "preserve", rule.sourceValue);
    case "shortHash": {
      const basis =
        rule.sourceValue.trim().toLowerCase() === "path"
          ? note.filePath
          : extractNoteTitle(note);
      const slugPrefix = slugifyText(basis, "pinyin");
      return shortHash(basis || slugPrefix || "post");
    }
    case "currentDate":
      return formatDate(now, rule.sourceValue || "YYYY-MM-DD");
    case "fileCreatedDate":
      return formatDate(note.createdAt ?? now, rule.sourceValue || "YYYY-MM-DD");
    case "fileModifiedDate":
      return formatDate(note.modifiedAt ?? now, rule.sourceValue || "YYYY-MM-DD");
    case "excerpt": {
      const maxLen = Number(rule.sourceValue) || 160;
      return extractExcerpt(note.body, maxLen);
    }
    case "firstImage":
      return extractFirstImageRef(note.body);
    case "inlineTags": {
      const tags = extractInlineTags(note.body);
      return tags.length > 0 ? tags : undefined;
    }
    case "wordCount":
      return countBodyWords(note.body);
    case "readingTime": {
      const wordsPerMin = Number(rule.sourceValue) || 300;
      return Math.max(1, Math.ceil(countBodyWords(note.body) / wordsPerMin));
    }
    case "static":
      return rule.sourceValue;
    case "template":
      return evaluateTemplate(rule.sourceValue, note);
    default:
      return undefined;
  }
}

function inferSmartFallback(field: AstroSchemaField, note: NoteContext): {
  value: unknown;
  detail: string;
} | null {
  const norm = normalizeKey(field.name);

  if (norm === "title") {
    return { value: extractNoteTitle(note), detail: "Inferred from note title/heading" };
  }
  if (norm === "description" || norm === "summary" || norm === "excerpt") {
    const excerpt = extractExcerpt(note.body, 160);
    if (excerpt) return { value: excerpt, detail: "Inferred from first paragraph" };
  }
  if (
    norm === "pubdate" ||
    norm === "publishedat" ||
    norm === "publishdate" ||
    norm === "date" ||
    norm === "createdat"
  ) {
    return {
      value: formatDate(note.createdAt ?? Date.now(), "YYYY-MM-DD"),
      detail: "Inferred from file creation date",
    };
  }
  if (norm === "updateddate" || norm === "updatedat" || norm === "lastmod") {
    return {
      value: formatDate(note.modifiedAt ?? Date.now(), "YYYY-MM-DD"),
      detail: "Inferred from file modified date",
    };
  }
  if (field.type === "image" || norm === "heroimage" || norm === "cover" || norm === "coverimage") {
    const firstImg = extractFirstImageRef(note.body);
    if (firstImg) return { value: firstImg, detail: "Inferred from first image in note" };
  }
  if (norm === "tags" && field.type === "array") {
    const inlineTags = extractInlineTags(note.body);
    if (inlineTags.length > 0) {
      return { value: inlineTags, detail: "Inferred from inline #tags" };
    }
  }
  if (norm === "draft" && field.type === "boolean") {
    return { value: false, detail: "Default false for published post" };
  }

  return null;
}

export function coerceFieldValue(value: unknown, field: AstroSchemaField): unknown {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  switch (field.type) {
    case "boolean": {
      if (typeof value === "boolean") return value;
      if (typeof value === "string") {
        const lower = value.trim().toLowerCase();
        if (lower === "true" || lower === "yes" || lower === "1") return true;
        if (lower === "false" || lower === "no" || lower === "0") return false;
      }
      return Boolean(value);
    }
    case "number": {
      if (typeof value === "number") return value;
      const num = Number(value);
      return Number.isNaN(num) ? value : num;
    }
    case "array": {
      if (Array.isArray(value)) {
        return value.map((v) => String(v).trim()).filter(Boolean);
      }
      if (typeof value === "string") {
        return value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      return [String(value)];
    }
    case "date": {
      if (value instanceof Date) return formatDate(value, "YYYY-MM-DD");
      const str = String(value).trim();
      // Preserve clean YYYY-MM-DD or ISO datetime strings
      if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(str)) return str;
      const parsed = new Date(str);
      if (!Number.isNaN(parsed.getTime())) {
        return formatDate(parsed, "YYYY-MM-DD");
      }
      return str;
    }
    case "string":
    case "enum":
    case "image":
    default:
      return typeof value === "string" ? value.trim() : value;
  }
}

export function validateFieldValue(
  value: unknown,
  field: AstroSchemaField
): { valid: boolean; error?: string } {
  const isEmpty =
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0 && field.required && field.defaultValue === undefined);

  if (field.required && isEmpty) {
    return { valid: false, error: `Field "${field.name}" is required.` };
  }
  if (isEmpty) {
    return { valid: true };
  }

  if (field.type === "number" && (typeof value !== "number" || Number.isNaN(value))) {
    return { valid: false, error: `Field "${field.name}" must be a valid number.` };
  }
  if (field.type === "boolean" && typeof value !== "boolean") {
    return { valid: false, error: `Field "${field.name}" must be a boolean.` };
  }
  if (field.type === "date") {
    const d = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(d.getTime())) {
      return { valid: false, error: `Field "${field.name}" must be a valid date.` };
    }
  }
  if (
    field.type === "enum" &&
    field.enumValues &&
    field.enumValues.length > 0 &&
    !field.enumValues.includes(String(value))
  ) {
    return {
      valid: false,
      error: `Must be one of: ${field.enumValues.join(", ")}`,
    };
  }

  return { valid: true };
}

/**
 * Resolve all Astro schema fields for a given note using:
 * 0) Remote article frontmatter (when updating an existing remote article and preferred)
 * 1) Overwrite auto-fill rules
 * 2) Existing note frontmatter (exact match or smart alias)
 * 3) Non-overwrite auto-fill rules
 * 4) Smart inference from note content/metadata
 * 5) Schema default values
 */
export function resolveFrontmatterFields(
  fields: AstroSchemaField[],
  collectionName: string,
  note: NoteContext,
  rules: AutoFillRule[],
  remoteFrontmatter?: Record<string, unknown> | null
): ResolvedFieldValue[] {
  const applicableRules = rules.filter(
    (r) => r.enabled && (r.collectionName === collectionName || r.collectionName === "*")
  );
  // Sort so collection-specific rules come before wildcard "*" rules
  applicableRules.sort((a, b) => {
    if (a.collectionName === b.collectionName) return 0;
    return a.collectionName === collectionName ? -1 : 1;
  });

  return fields.map((field) => {
    const matchingRules = applicableRules.filter((r) => r.targetField === field.name);
    const overwriteRule = matchingRules.find((r) => r.overwriteExisting);
    const fallbackRule = matchingRules.find((r) => !r.overwriteExisting);

    let rawValue: unknown = undefined;
    let source: FieldFillSource = "missing";
    let sourceDetail: string | undefined;

    // 0. Remote frontmatter priority (if remote article already exists)
    if (remoteFrontmatter) {
      const remoteMatch = findFrontmatterMatch(remoteFrontmatter, field.name);
      if (remoteMatch) {
        rawValue = remoteMatch.value;
        source = "remote-existing";
        sourceDetail =
          remoteMatch.source === "frontmatter-exact"
            ? `Remote Frontmatter "${remoteMatch.matchedKey}"`
            : `Remote Alias "${remoteMatch.matchedKey}"`;
      }
    }

    // 1. Overwrite rule
    if (rawValue === undefined && overwriteRule) {
      const candidate = evaluateRule(overwriteRule, note);
      if (candidate !== undefined && candidate !== null && candidate !== "") {
        rawValue = candidate;
        source = "rule";
        sourceDetail = `Rule (${overwriteRule.sourceType})`;
      }
    }

    // 2. Existing frontmatter match (exact or alias)
    if (rawValue === undefined) {
      const fmMatch = findFrontmatterMatch(note.frontmatter, field.name);
      if (fmMatch) {
        rawValue = fmMatch.value;
        source = fmMatch.source;
        sourceDetail =
          fmMatch.source === "frontmatter-exact"
            ? `Frontmatter "${fmMatch.matchedKey}"`
            : `Matched alias "${fmMatch.matchedKey}"`;
      }
    }

    // 3. Non-overwrite auto-fill rule
    if (rawValue === undefined && fallbackRule) {
      const candidate = evaluateRule(fallbackRule, note);
      if (candidate !== undefined && candidate !== null && candidate !== "") {
        rawValue = candidate;
        source = "rule";
        sourceDetail = `Rule (${fallbackRule.sourceType})`;
      }
    }

    // 4. Smart inference
    if (rawValue === undefined) {
      const inferred = inferSmartFallback(field, note);
      if (inferred) {
        rawValue = inferred.value;
        source = "smart-inference";
        sourceDetail = inferred.detail;
      }
    }

    // 5. Schema default
    if (rawValue === undefined && field.defaultValue !== undefined) {
      rawValue = field.defaultValue;
      source = "schema-default";
      sourceDetail = "Schema default";
    }

    const coerced = coerceFieldValue(rawValue, field);
    const validation = validateFieldValue(coerced, field);

    return {
      field,
      value: coerced,
      source: coerced === undefined ? "missing" : source,
      sourceDetail,
      valid: validation.valid,
      validationError: validation.error,
    };
  });
}
