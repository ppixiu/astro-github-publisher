import { pinyin } from "pinyin-pro";

/**
 * Deterministic 8-char hex hash of arbitrary UTF-8 string (double FNV-1a 32-bit).
 * Synchronous so it works identically in Obsidian mobile, desktop, and Node tests.
 */
export function shortHash(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return (part1 + part2).slice(0, 6);
}

export type SlugMode = "preserve" | "pinyin";

/**
 * Convert arbitrary text into a clean directory/file slug without spaces or special characters.
 * - `preserve` (default): keeps original letters & numbers (including CJK), lowercases ASCII,
 *   and escapes/replaces any whitespace or special character sequences with `-`.
 * - `pinyin`: transliterates Chinese characters into ASCII pinyin `[a-z0-9-]`.
 */
export function slugifyText(input: string, mode: SlugMode = "preserve"): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  if (mode === "pinyin") {
    const tokens = pinyin(trimmed, {
      toneType: "none",
      type: "array",
      nonZh: "consecutive",
    });

    return tokens
      .join(" ")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  return trimmed
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generate a deterministic directory slug from an article title.
 * Guaranteed to contain no spaces or special characters (`^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$`).
 */
export function generateArticleSlug(
  title: string,
  options?: { includeHashSuffix?: boolean; slugMode?: SlugMode }
): string {
  const cleanTitle = title.trim();
  const base = slugifyText(cleanTitle, options?.slugMode ?? "preserve");
  const hash = shortHash(cleanTitle || "untitled");

  if (!base) {
    return `post-${hash}`;
  }
  if (options?.includeHashSuffix) {
    return `${base}-${hash}`;
  }
  return base;
}

/**
 * Validate that a directory/slug strictly contains no spaces or special characters.
 */
export function isValidCleanSlug(slug: string): boolean {
  return /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(slug);
}

/**
 * Resolve a unique directory slug under the target Astro collection directory.
 * - If an existing directory has an `index.md` whose title matches `title`,
 *   it returns that directory with `isOverwrite: true`.
 * - If another article with a different title already occupies that slug,
 *   it disambiguates deterministically with a short hash or numeric suffix.
 */
export function resolveUniqueArticleSlug(
  title: string,
  existingFolderTitleMap: Map<string, string | null>,
  options?: {
    includeHashSuffix?: boolean;
    slugMode?: SlugMode;
    preferredSlug?: string;
    previousSlugForNote?: string;
  }
): { slug: string; isOverwrite: boolean } {
  const normalizedTitle = title.trim();

  // 1. If a previous publish record exists with the same title and still exists in repo
  if (options?.previousSlugForNote && isValidCleanSlug(options.previousSlugForNote)) {
    const prevFolderTitle = existingFolderTitleMap.get(options.previousSlugForNote);
    if (prevFolderTitle !== undefined && prevFolderTitle?.trim() === normalizedTitle) {
      return { slug: options.previousSlugForNote, isOverwrite: true };
    }
  }

  // 2. Check if any existing folder in the repo already has the exact same article title
  for (const [folderName, folderTitle] of existingFolderTitleMap.entries()) {
    if (
      folderTitle !== null &&
      folderTitle.trim() === normalizedTitle &&
      isValidCleanSlug(folderName)
    ) {
      return { slug: folderName, isOverwrite: true };
    }
  }

  // 3. Determine base slug
  const baseCandidate =
    options?.preferredSlug && isValidCleanSlug(options.preferredSlug)
      ? options.preferredSlug
      : generateArticleSlug(normalizedTitle, {
          includeHashSuffix: options?.includeHashSuffix,
          slugMode: options?.slugMode,
        });

  if (!existingFolderTitleMap.has(baseCandidate)) {
    return { slug: baseCandidate, isOverwrite: false };
  }

  // Folder exists! Check if it has the same title (or empty/missing title metadata)
  const existingTitle = existingFolderTitleMap.get(baseCandidate);
  if (existingTitle !== null && existingTitle !== undefined && existingTitle.trim() === normalizedTitle) {
    return { slug: baseCandidate, isOverwrite: true };
  }

  // Collision with a different article: disambiguate with deterministic hash
  const hash = shortHash(normalizedTitle || baseCandidate);
  const hashedCandidate = baseCandidate.endsWith(`-${hash}`)
    ? baseCandidate
    : `${baseCandidate}-${hash}`;

  if (!existingFolderTitleMap.has(hashedCandidate)) {
    return { slug: hashedCandidate, isOverwrite: false };
  }
  if (existingFolderTitleMap.get(hashedCandidate)?.trim() === normalizedTitle) {
    return { slug: hashedCandidate, isOverwrite: true };
  }

  let counter = 2;
  while (existingFolderTitleMap.has(`${hashedCandidate}-${counter}`)) {
    if (existingFolderTitleMap.get(`${hashedCandidate}-${counter}`)?.trim() === normalizedTitle) {
      return { slug: `${hashedCandidate}-${counter}`, isOverwrite: true };
    }
    counter++;
  }

  return { slug: `${hashedCandidate}-${counter}`, isOverwrite: false };
}

/**
 * Sanitize an attachment filename so it contains no spaces or special characters,
 * preserving the extension and guaranteeing uniqueness within the article folder.
 */
export function sanitizeAttachmentFileName(
  fileName: string,
  usedNames: Set<string>,
  slugMode: SlugMode = "preserve"
): string {
  const lastDot = fileName.lastIndexOf(".");
  const rawStem = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  const rawExt = lastDot > 0 ? fileName.slice(lastDot + 1) : "";

  const cleanStem = slugifyText(rawStem, slugMode) || `asset-${shortHash(fileName)}`;
  const cleanExt = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "");

  const buildName = (suffix: string) =>
    cleanExt ? `${cleanStem}${suffix}.${cleanExt}` : `${cleanStem}${suffix}`;

  let candidate = buildName("");
  let counter = 2;
  while (usedNames.has(candidate)) {
    candidate = buildName(`-${counter}`);
    counter++;
  }
  usedNames.add(candidate);
  return candidate;
}
