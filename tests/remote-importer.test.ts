import { describe, expect, it } from "vitest";
import {
  importRemoteArticleToVault,
  sanitizeObsidianFileName,
  type VaultWriteAdapter,
} from "../src/markdown/remote-importer";
import type { RemoteArticleSummary } from "../src/types";

function createMemoryVault(initialText: Record<string, string> = {}) {
  const files = new Map<string, string | Uint8Array>(Object.entries(initialText));
  const folders = new Set<string>();

  const adapter: VaultWriteAdapter = {
    exists: async (path) => files.has(path),
    ensureFolder: async (folderPath) => {
      folders.add(folderPath);
    },
    writeText: async (path, content) => {
      files.set(path, content);
    },
    writeBinary: async (path, data) => {
      files.set(path, data);
    },
  };

  return { files, folders, adapter };
}

describe("remote article importer", () => {
  const sampleArticle: RemoteArticleSummary = {
    slug: "astro-guide",
    kind: "folder",
    folderPath: "src/content/blog/astro-guide",
    markdownPath: "src/content/blog/astro-guide/index.md",
    markdownFileName: "index.md",
    sha: "sha-1",
    title: "Astro Guide",
    frontmatter: {
      title: "Astro Guide",
      heroImage: "./cover.png",
    },
    body: "Hello\n\n![cover](./cover.png)",
    rawContent:
      "---\ntitle: Astro Guide\nheroImage: ./cover.png\n---\n\nHello\n\n![cover](./cover.png)\n",
    htmlUrl: "https://github.com/u/r/tree/main/src/content/blog/astro-guide",
  };

  it("imports article and attachments into per-article subfolder", async () => {
    const { files, adapter } = createMemoryVault();

    const result = await importRemoteArticleToVault({
      article: sampleArticle,
      options: {
        targetFolder: "Imported/Blog",
        includeAttachments: true,
        createArticleSubfolder: true,
        overwriteExisting: false,
      },
      vault: adapter,
      fetchAttachments: async () => [
        { name: "cover.png", path: "src/content/blog/astro-guide/cover.png", sha: "img1" },
      ],
      fetchFileBytes: async () => new Uint8Array([9, 8, 7]),
    });

    expect(result).toEqual({
      slug: "astro-guide",
      title: "Astro Guide",
      notePath: "Imported/Blog/astro-guide/Astro Guide.md",
      status: "imported",
      attachmentCount: 1,
    });
    expect(files.get("Imported/Blog/astro-guide/Astro Guide.md")).toBe(sampleArticle.rawContent);
    expect(files.get("Imported/Blog/astro-guide/cover.png")).toEqual(new Uint8Array([9, 8, 7]));
  });

  it("rewrites relative attachment links when importing in flat mode and skips existing when disabled", async () => {
    const { files, adapter } = createMemoryVault();

    const flatResult = await importRemoteArticleToVault({
      article: sampleArticle,
      options: {
        targetFolder: "Imported",
        includeAttachments: true,
        createArticleSubfolder: false,
        overwriteExisting: false,
      },
      vault: adapter,
      fetchAttachments: async () => [
        { name: "cover.png", path: "src/content/blog/astro-guide/cover.png", sha: "img1" },
      ],
      fetchFileBytes: async () => new Uint8Array([1, 2]),
    });

    expect(flatResult.notePath).toBe("Imported/Astro Guide.md");
    const savedMd = String(files.get("Imported/Astro Guide.md"));
    expect(savedMd).toContain("heroImage: ./attachments/astro-guide/cover.png");
    expect(savedMd).toContain("![cover](./attachments/astro-guide/cover.png)");
    expect(files.has("Imported/attachments/astro-guide/cover.png")).toBe(true);

    const skipped = await importRemoteArticleToVault({
      article: sampleArticle,
      options: {
        targetFolder: "Imported",
        includeAttachments: true,
        createArticleSubfolder: false,
        overwriteExisting: false,
      },
      vault: adapter,
      fetchAttachments: async () => [],
      fetchFileBytes: async () => null,
    });
    expect(skipped.status).toBe("skipped-exists");
  });

  it("sanitizes Obsidian reserved filename characters including brackets", () => {
    expect(sanitizeObsidianFileName("My [Draft] Post: Test?#1")).toBe("My -Draft- Post- Test-1");
  });
});
