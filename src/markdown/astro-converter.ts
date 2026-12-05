import { stringify as stringifyYaml } from "yaml";
import type {
  AstroSchemaField,
  AttachmentAsset,
  ConvertedMarkdownResult,
  PublishOptions,
} from "../types";
import { sanitizeAttachmentFileName } from "../utils/slug";

export interface ResolvedVaultFile {
  vaultPath: string;
  fileName: string;
  data: Uint8Array;
}

export interface AttachmentResolver {
  resolve(refPath: string, sourceFilePath: string): Promise<ResolvedVaultFile | null>;
}

const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "avif",
  "bmp",
  "ico",
]);

function isExternalUrl(ref: string): boolean {
  return /^(?:https?:\/\/|mailto:|tel:|data:|#)/i.test(ref.trim());
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : "";
}

function isImageFile(fileName: string): boolean {
  return IMAGE_EXTENSIONS.has(getExtension(fileName));
}

function stripWikiLinkBrackets(raw: string): string {
  const trimmed = raw.trim();
  const wikiMatch = trimmed.match(/^!?\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]$/);
  if (wikiMatch) return wikiMatch[1].trim();
  return trimmed;
}

/**
 * Protect fenced code blocks and inline code spans with unique tokens
 * so Obsidian syntax transformations never touch code content.
 */
function protectCodeSections(markdown: string): {
  masked: string;
  restore: (text: string) => string;
} {
  const tokens: string[] = [];
  const makePlaceholder = (idx: number) => `\u0000CODE_BLOCK_${idx}\u0000`;

  // 1. Fenced code blocks (``` or ~~~)
  let masked = markdown.replace(
    /(^|\r?\n)([ \t]*(?:`{3,}|~{3,})[^\r\n]*\r?\n[\s\S]*?\r?\n[ \t]*(?:`{3,}|~{3,})[ \t]*)(?=\r?\n|$)/g,
    (_m, prefix: string, block: string) => {
      const idx = tokens.length;
      tokens.push(block);
      return `${prefix}${makePlaceholder(idx)}`;
    }
  );

  // 2. Inline code spans
  masked = masked.replace(/(`+)([\s\S]*?)\1/g, (full) => {
    const idx = tokens.length;
    tokens.push(full);
    return makePlaceholder(idx);
  });

  return {
    masked,
    restore: (text: string) =>
      text.replace(/\u0000CODE_BLOCK_(\d+)\u0000/g, (_m, i: string) => {
        return tokens[Number(i)] ?? "";
      }),
  };
}

function convertCallouts(text: string, mode: PublishOptions["calloutMode"]): string {
  if (mode === "keep") return text;

  const lines = text.split(/\r?\n/);
  const result: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const calloutMatch = line.match(/^(\s*>\s*)\[!([A-Za-z0-9_-]+)\][+-]?(?:\s+(.*))?$/);
    if (calloutMatch) {
      const prefix = calloutMatch[1];
      const rawType = calloutMatch[2];
      const title = (calloutMatch[3] ?? "").trim();

      if (mode === "gfm-alert") {
        const gfmType = rawType.toUpperCase();
        result.push(`${prefix}[!${gfmType}]`);
        if (title) {
          result.push(`${prefix}**${title}**`);
        }
      } else {
        // "blockquote"
        const label = rawType.charAt(0).toUpperCase() + rawType.slice(1).toLowerCase();
        if (title) {
          result.push(`${prefix}**${label}: ${title}**`);
        } else {
          result.push(`${prefix}**${label}**`);
        }
      }
    } else {
      result.push(line);
    }
  }

  return result.join("\n");
}

/**
 * Convert an Obsidian note (body + resolved frontmatter) into Astro-compatible
 * Markdown (`index.md`) and extract + sanitize all referenced local attachments.
 */
export async function convertNoteToAstroMarkdown(params: {
  body: string;
  sourceFilePath: string;
  frontmatter: Record<string, unknown>;
  schemaFields: AstroSchemaField[];
  options: PublishOptions;
  resolver: AttachmentResolver;
}): Promise<ConvertedMarkdownResult> {
  const {
    body,
    sourceFilePath,
    frontmatter,
    schemaFields,
    options,
    resolver,
  } = params;

  const warnings: string[] = [];
  const usedFileNames = new Set<string>(["index.md", "index.mdx"]);
  const attachmentByVaultPath = new Map<string, AttachmentAsset>();
  const attachments: AttachmentAsset[] = [];

  const registerAttachment = async (rawRef: string): Promise<AttachmentAsset | null> => {
    const cleanRef = decodeURIComponent(stripWikiLinkBrackets(rawRef).replace(/^<|>$/g, "").trim());
    if (!cleanRef || isExternalUrl(cleanRef)) {
      return null;
    }

    const resolved = await resolver.resolve(cleanRef, sourceFilePath);
    if (!resolved) {
      return null;
    }

    const existing = attachmentByVaultPath.get(resolved.vaultPath);
    if (existing) {
      return existing;
    }

    const sanitizedFileName = sanitizeAttachmentFileName(
      resolved.fileName,
      usedFileNames,
      options.slugMode ?? "preserve"
    );
    const asset: AttachmentAsset = {
      originalRef: rawRef,
      vaultPath: resolved.vaultPath,
      sanitizedFileName,
      relativeRepoRef: `./${sanitizedFileName}`,
      data: resolved.data,
    };
    attachmentByVaultPath.set(resolved.vaultPath, asset);
    attachments.push(asset);
    return asset;
  };

  // 1. Process frontmatter image/local-asset references
  const finalFrontmatter: Record<string, unknown> = {};
  const imageFieldNames = new Set(
    schemaFields.filter((f) => f.type === "image").map((f) => f.name)
  );

  for (const [key, val] of Object.entries(frontmatter)) {
    if (val === undefined) continue;

    if (
      typeof val === "string" &&
      (imageFieldNames.has(key) || /^\[\[.*\]\]$/.test(val.trim()))
    ) {
      const refCandidate = stripWikiLinkBrackets(val);
      if (refCandidate && !isExternalUrl(refCandidate)) {
        const asset = await registerAttachment(val);
        if (asset) {
          finalFrontmatter[key] = asset.relativeRepoRef;
          continue;
        } else if (imageFieldNames.has(key)) {
          warnings.push(`Could not resolve frontmatter image "${key}": ${val}`);
        }
      }
    }

    finalFrontmatter[key] = val;
  }

  // 2. Protect code blocks & inline code before transforming body
  const { masked, restore } = protectCodeSections(body);
  let processed = masked;

  // Strip Obsidian comments `%% ... %%`
  processed = processed.replace(/%%[\s\S]*?%%/g, "");

  // 3. Convert Obsidian wiki embeds `![[target|alt|size]]`
  const wikiEmbedRegex = /!\[\[([^\]]+)\]\]/g;
  const wikiEmbedMatches = Array.from(processed.matchAll(wikiEmbedRegex));
  for (const match of wikiEmbedMatches) {
    const fullMatch = match[0];
    const inner = match[1];
    const parts = inner.split("|");
    const targetAndSubpath = parts[0].split("#")[0].trim();
    const tailParts = parts.slice(1).map((p) => p.trim());

    // Ignore pure numeric width hints like `|300` or `|300x200`
    const altParts = tailParts.filter((p) => p && !/^\d+(?:x\d+)?$/i.test(p));
    const altText = altParts[0] ?? "";

    const asset = await registerAttachment(targetAndSubpath);
    if (asset) {
      const replacement = isImageFile(asset.sanitizedFileName)
        ? `![${altText}](${asset.relativeRepoRef})`
        : `[${altText || asset.sanitizedFileName}](${asset.relativeRepoRef})`;
      processed = processed.replace(fullMatch, replacement);
    } else if (/\.(md|markdown)$/i.test(targetAndSubpath) || !targetAndSubpath.includes(".")) {
      // Embedded markdown note that cannot be bundled as binary attachment
      warnings.push(`Note embed "![[${inner}]]" converted to text reference.`);
      processed = processed.replace(fullMatch, altText || targetAndSubpath);
    } else {
      warnings.push(`Attachment not found in vault: "${targetAndSubpath}".`);
    }
  }

  // 4. Convert standard Markdown local images `![alt](path)` and local links `[label](path)`
  const mdLinkRegex = /(!?)\[([^\]]*)\]\((<[^>]+>|[^)\s]+)(\s+"[^"]*")?\)/g;
  const mdMatches = Array.from(processed.matchAll(mdLinkRegex));
  for (const match of mdMatches) {
    const fullMatch = match[0];
    const bang = match[1];
    const label = match[2];
    const rawTarget = match[3];
    const titleAttr = match[4] ?? "";
    const cleanTarget = rawTarget.replace(/^<|>$/g, "").trim();

    if (isExternalUrl(cleanTarget)) {
      continue;
    }

    // Do not try to bundle `.md` note links as attachments
    if (!bang && /\.md(?:$|[?#])/i.test(cleanTarget)) {
      continue;
    }

    const asset = await registerAttachment(cleanTarget);
    if (asset) {
      const replacement = `${bang}[${label}](${asset.relativeRepoRef}${titleAttr})`;
      processed = processed.replace(fullMatch, replacement);
    } else if (bang) {
      warnings.push(`Local image not found in vault: "${cleanTarget}".`);
    }
  }

  // 5. Convert non-embed Obsidian wikilinks `[[Page#Section|Alias]]` -> `Alias` or `Page`
  processed = processed.replace(/\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
    const parts = inner.split("|");
    const target = parts[0].split("#")[0].trim();
    const alias = parts[1]?.trim();
    if (options.wikilinkMode === "strip") {
      return alias || target;
    }
    return alias || target;
  });

  // 6. Convert Obsidian highlights `==text==` -> `<mark>text</mark>`
  processed = processed.replace(/==([^=\r\n]+?)==/g, "<mark>$1</mark>");

  // 7. Convert Obsidian callouts `> [!type]`
  processed = convertCallouts(processed, options.calloutMode);

  // 8. Strip Obsidian block IDs ` ^block-id` at end of lines
  processed = processed.replace(/[ \t]+\^[A-Za-z0-9-]+(?=\r?\n|$)/g, "");

  // 9. Restore protected code blocks & inline code
  processed = restore(processed).replace(/^\n+/, "");

  // 10. Serialize YAML frontmatter + Astro body
  const yamlText = stringifyYaml(finalFrontmatter, {
    lineWidth: 0,
  }).trimEnd();

  const fullMarkdown = yamlText
    ? `---\n${yamlText}\n---\n\n${processed.trimEnd()}\n`
    : `${processed.trimEnd()}\n`;

  return {
    markdown: fullMarkdown,
    body: processed.trimEnd(),
    frontmatter: finalFrontmatter,
    attachments,
    warnings,
  };
}
