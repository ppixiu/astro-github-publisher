import { stringify as stringifyYaml } from "yaml";
import type { RemoteArticleAttachment, RemoteArticleSummary } from "../types";

export interface VaultWriteAdapter {
  exists(path: string): Promise<boolean>;
  ensureFolder(folderPath: string): Promise<void>;
  writeText(path: string, content: string, overwrite: boolean): Promise<void>;
  writeBinary(path: string, data: Uint8Array, overwrite: boolean): Promise<void>;
}

export interface RemoteImportOptions {
  targetFolder: string;
  includeAttachments: boolean;
  createArticleSubfolder: boolean;
  overwriteExisting: boolean;
}

export interface ImportedArticleResult {
  slug: string;
  title: string;
  notePath: string;
  status: "imported" | "skipped-exists";
  attachmentCount: number;
}

export function normalizeVaultPath(raw: string): string {
  return raw
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/+/g, "/");
}

export function sanitizeObsidianFileName(name: string, fallback = "untitled"): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|#^\[\]]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s-]+|[.\s-]+$/g, "");
  return cleaned || fallback;
}

export function rewriteAttachmentRefsInMarkdown(
  rawContent: string,
  frontmatter: Record<string, unknown>,
  body: string,
  attachmentRelDir: string,
  attachmentNames: string[]
): string {
  if (attachmentNames.length === 0 || !attachmentRelDir || attachmentRelDir === ".") {
    return rawContent;
  }

  const nameSet = new Set(attachmentNames);
  const replaceRelRef = (val: string): string => {
    const trimmed = val.trim();
    const clean = trimmed.replace(/^\.\//, "");
    if (nameSet.has(clean)) {
      return `./${attachmentRelDir}/${clean}`;
    }
    return val;
  };

  const nextFm: Record<string, unknown> = {};
  let fmChanged = false;
  for (const [k, v] of Object.entries(frontmatter)) {
    if (typeof v === "string") {
      const updated = replaceRelRef(v);
      if (updated !== v) fmChanged = true;
      nextFm[k] = updated;
    } else {
      nextFm[k] = v;
    }
  }

  let nextBody = body;
  for (const fileName of attachmentNames) {
    const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(\\]\\()(\\./)?${escaped}(\\))`, "g");
    nextBody = nextBody.replace(regex, `$1./${attachmentRelDir}/${fileName}$3`);
  }

  if (!fmChanged && nextBody === body) {
    return rawContent;
  }

  const yamlText = stringifyYaml(nextFm, { lineWidth: 0 }).trimEnd();
  return yamlText
    ? `---\n${yamlText}\n---\n\n${nextBody.trimEnd()}\n`
    : `${nextBody.trimEnd()}\n`;
}

export async function importRemoteArticleToVault(params: {
  article: RemoteArticleSummary;
  options: RemoteImportOptions;
  vault: VaultWriteAdapter;
  fetchAttachments: (article: RemoteArticleSummary) => Promise<RemoteArticleAttachment[]>;
  fetchFileBytes: (path: string, sha?: string) => Promise<Uint8Array | null>;
}): Promise<ImportedArticleResult> {
  const { article, options, vault, fetchAttachments, fetchFileBytes } = params;
  const targetDir = normalizeVaultPath(options.targetFolder);
  const slugDirName = sanitizeObsidianFileName(article.slug, "post");
  const noteFileName = sanitizeObsidianFileName(article.title || article.slug, slugDirName);

  const noteFolder = options.createArticleSubfolder
    ? targetDir
      ? `${targetDir}/${slugDirName}`
      : slugDirName
    : targetDir;
  const notePath = noteFolder ? `${noteFolder}/${noteFileName}.md` : `${noteFileName}.md`;

  if (!options.overwriteExisting && (await vault.exists(notePath))) {
    return {
      slug: article.slug,
      title: article.title,
      notePath,
      status: "skipped-exists",
      attachmentCount: 0,
    };
  }

  let downloadedCount = 0;
  const downloadedNames: string[] = [];
  let attachmentRelDir = ".";
  let attachmentFolder = noteFolder;

  if (options.includeAttachments && article.kind === "folder") {
    const attachments = article.attachments ?? (await fetchAttachments(article));
    if (attachments.length > 0) {
      if (!options.createArticleSubfolder) {
        attachmentRelDir = `attachments/${slugDirName}`;
        attachmentFolder = targetDir ? `${targetDir}/${attachmentRelDir}` : attachmentRelDir;
      }
      if (attachmentFolder) {
        await vault.ensureFolder(attachmentFolder);
      }
      for (const att of attachments) {
        const bytes = await fetchFileBytes(att.path, att.sha);
        if (!bytes) continue;
        const attPath = attachmentFolder ? `${attachmentFolder}/${att.name}` : att.name;
        await vault.writeBinary(attPath, bytes, options.overwriteExisting);
        downloadedNames.push(att.name);
        downloadedCount++;
      }
    }
  }

  if (noteFolder) {
    await vault.ensureFolder(noteFolder);
  }

  const finalMarkdown = rewriteAttachmentRefsInMarkdown(
    article.rawContent,
    article.frontmatter,
    article.body,
    attachmentRelDir,
    downloadedNames
  );
  await vault.writeText(notePath, finalMarkdown, options.overwriteExisting);

  return {
    slug: article.slug,
    title: article.title,
    notePath,
    status: "imported",
    attachmentCount: downloadedCount,
  };
}
