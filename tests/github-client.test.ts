import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
  requestUrl: vi.fn(),
}));

import { GitHubAstroClient, utf8ToBase64, type HttpRequestFn } from "../src/github/client";

describe("GitHubAstroClient", () => {
  it("auto-detects astro.config and src/content.config.ts collections", async () => {
    const contentConfig = `
      import { defineCollection, z } from 'astro:content';
      import { glob } from 'astro/loaders';
      export const collections = {
        blog: defineCollection({
          loader: glob({ base: './src/content/blog', pattern: '**/*.md' }),
          schema: z.object({
            title: z.string(),
            pubDate: z.coerce.date(),
          }),
        }),
      };
    `;

    const transport: HttpRequestFn = async ({ url }) => {
      if (url.includes("/contents/astro.config.mjs")) {
        return {
          status: 200,
          text: "",
          json: {
            type: "file",
            sha: "abc",
            content: utf8ToBase64("export default {};"),
          },
        };
      }
      if (url.includes("/contents/src/content.config.ts")) {
        return {
          status: 200,
          text: "",
          json: {
            type: "file",
            sha: "def",
            content: utf8ToBase64(contentConfig),
          },
        };
      }
      return { status: 404, text: "Not Found", json: { message: "Not Found" } };
    };

    const client = new GitHubAstroClient(
      { token: "ghp_test", owner: "user", repo: "astro-blog", branch: "main" },
      transport
    );

    const detected = await client.detectAstroRepoConfig();
    expect(detected.isAstroRepo).toBe(true);
    expect(detected.astroConfigPath).toBe("astro.config.mjs");
    expect(detected.contentConfigPath).toBe("src/content.config.ts");
    expect(detected.collections).toHaveLength(1);
    expect(detected.collections[0].name).toBe("blog");
    expect(detected.collections[0].directory).toBe("src/content/blog");
    expect(detected.collections[0].fields.map((f) => f.name)).toEqual(["title", "pubDate"]);
  });

  it("publishes markdown + attachments in one atomic commit and deletes stale files", async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    let blobCounter = 0;

    const transport: HttpRequestFn = async ({ url, method, body }) => {
      const parsedBody = body ? JSON.parse(body) : undefined;
      calls.push({ url, method, body: parsedBody });

      if (url.endsWith("/git/ref/heads/main")) {
        return { status: 200, text: "", json: { object: { sha: "commit-old" } } };
      }
      if (url.endsWith("/git/commits/commit-old")) {
        return { status: 200, text: "", json: { tree: { sha: "tree-base" } } };
      }
      if (url.includes("/contents/src/content/blog/my-post?")) {
        return {
          status: 200,
          text: "",
          json: [
            { name: "index.md", path: "src/content/blog/my-post/index.md", type: "file", sha: "1" },
            { name: "old-pic.png", path: "src/content/blog/my-post/old-pic.png", type: "file", sha: "2" },
          ],
        };
      }
      if (url.endsWith("/git/blobs")) {
        blobCounter++;
        return { status: 201, text: "", json: { sha: `blob-${blobCounter}` } };
      }
      if (url.endsWith("/git/trees")) {
        return { status: 201, text: "", json: { sha: "tree-new" } };
      }
      if (url.endsWith("/git/commits") && method === "POST") {
        return { status: 201, text: "", json: { sha: "commit-new" } };
      }
      if (url.endsWith("/git/refs/heads/main") && method === "PATCH") {
        return { status: 200, text: "", json: { ref: "refs/heads/main" } };
      }
      return { status: 404, text: "Not Found", json: {} };
    };

    const client = new GitHubAstroClient(
      { token: "ghp_test", owner: "user", repo: "astro-blog", branch: "main" },
      transport
    );

    const result = await client.publishArticleAtomic({
      collectionDir: "src/content/blog",
      slug: "my-post",
      markdownContent: "---\ntitle: Hello\n---\n\nBody\n",
      attachments: [
        {
          originalRef: "cover.png",
          vaultPath: "cover.png",
          sanitizedFileName: "cover.png",
          relativeRepoRef: "./cover.png",
          data: new Uint8Array([1, 2, 3]),
        },
      ],
      commitMessage: "publish: blog/my-post",
      cleanupStaleAttachments: true,
    });

    expect(result.commitSha).toBe("commit-new");
    expect(result.articleFolderPath).toBe("src/content/blog/my-post");

    const treeCall = calls.find((c) => c.url.endsWith("/git/trees"));
    expect(treeCall?.body).toEqual({
      base_tree: "tree-base",
      tree: [
        {
          path: "src/content/blog/my-post/index.md",
          mode: "100644",
          type: "blob",
          sha: "blob-1",
        },
        {
          path: "src/content/blog/my-post/cover.png",
          mode: "100644",
          type: "blob",
          sha: "blob-2",
        },
        {
          path: "src/content/blog/my-post/old-pic.png",
          mode: "100644",
          type: "blob",
          sha: null,
        },
      ],
    });
  });

  it("detects imported postSchema via tsconfig paths when using custom loader", async () => {
    const repoFiles: Record<string, string> = {
      "astro.config.ts": "export default {};",
      "tsconfig.json": JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: { "~/*": ["./src/*"] },
        },
      }),
      "src/content.config.ts": `
        import { defineCollection } from 'astro:content';
        import { PocketBaseLoader, postSchema } from '~/lib/loader/PocketBaseLoader';

        const blog = defineCollection({
          type: 'content_layer',
          loader: PocketBaseLoader({ url: import.meta.env.POCKETBASE_URL }),
          schema: postSchema,
        });

        export const collections = { blog };
      `,
      "src/lib/loader/PocketBaseLoader.ts": `
        import { z } from 'astro:content';
        export function PocketBaseLoader(_opts: unknown) { return async () => []; }
        export const postSchema = z.object({
          title: z.string(),
          pubDate: z.coerce.date(),
          draft: z.boolean().default(false),
        });
      `,
    };

    const transport: HttpRequestFn = async ({ url }) => {
      for (const [path, content] of Object.entries(repoFiles)) {
        if (url.includes(`/contents/${path}?`) || url.endsWith(`/contents/${path}`)) {
          return {
            status: 200,
            text: "",
            json: {
              type: "file",
              sha: "sha",
              content: utf8ToBase64(content),
            },
          };
        }
      }
      return { status: 404, text: "Not Found", json: { message: "Not Found" } };
    };

    const client = new GitHubAstroClient(
      { token: "ghp_test", owner: "user", repo: "astro-blog", branch: "main" },
      transport
    );

    const detected = await client.detectAstroRepoConfig();
    expect(detected.isAstroRepo).toBe(true);
    expect(detected.warnings).toEqual([]);
    expect(detected.collections).toHaveLength(1);
    expect(detected.collections[0]).toMatchObject({
      name: "blog",
      loaderType: "custom",
    });
    expect(detected.collections[0].fields.map((f) => f.name)).toEqual([
      "title",
      "pubDate",
      "draft",
    ]);
  });

  it("lists remote folder and flat articles, fetches attachments, and inspects existing frontmatter", async () => {
    const transport: HttpRequestFn = async ({ url }) => {
      if (url.includes("/contents/src/content/blog?")) {
        return {
          status: 200,
          text: "",
          json: [
            { name: "alpha-post", path: "src/content/blog/alpha-post", type: "dir", sha: "d1" },
            { name: "beta-post.md", path: "src/content/blog/beta-post.md", type: "file", sha: "f1" },
          ],
        };
      }
      if (url.includes("/contents/src/content/blog/alpha-post?")) {
        return {
          status: 200,
          text: "",
          json: [
            { name: "index.md", path: "src/content/blog/alpha-post/index.md", type: "file", sha: "m1", size: 120 },
            { name: "cover.png", path: "src/content/blog/alpha-post/cover.png", type: "file", sha: "img1", size: 2048 },
          ],
        };
      }
      if (url.includes("/contents/src/content/blog/alpha-post/index.md")) {
        return {
          status: 200,
          text: "",
          json: {
            type: "file",
            sha: "m1",
            content: utf8ToBase64("---\ntitle: Alpha Post\npubDate: 2026-01-10\ntags:\n  - astro\n---\n\nAlpha body\n"),
          },
        };
      }
      if (url.includes("/contents/src/content/blog/beta-post.md")) {
        return {
          status: 200,
          text: "",
          json: {
            type: "file",
            sha: "f1",
            content: utf8ToBase64("---\ntitle: Beta Post\npubDate: 2026-05-20\ndraft: true\n---\n\nBeta body\n"),
          },
        };
      }
      if (url.includes("/contents/src/content/blog/alpha-post/cover.png")) {
        return {
          status: 200,
          text: "",
          json: { type: "file", sha: "img1", content: "" },
        };
      }
      if (url.endsWith("/git/blobs/img1")) {
        return {
          status: 200,
          text: "",
          json: { sha: "img1", encoding: "base64", content: "AQID" },
        };
      }
      return { status: 404, text: "Not Found", json: {} };
    };

    const client = new GitHubAstroClient(
      { token: "ghp_test", owner: "user", repo: "astro-blog", branch: "main" },
      transport
    );

    const articles = await client.listRemoteArticles("src/content/blog");
    expect(articles.map((a) => a.slug)).toEqual(["beta-post", "alpha-post"]);
    expect(articles[0]).toMatchObject({
      slug: "beta-post",
      kind: "file",
      title: "Beta Post",
    });
    expect(articles[1]).toMatchObject({
      slug: "alpha-post",
      kind: "folder",
      title: "Alpha Post",
      markdownFileName: "index.md",
    });

    const attachments = await client.getRemoteArticleAttachments(articles[1]);
    expect(attachments).toEqual([
      { name: "cover.png", path: "src/content/blog/alpha-post/cover.png", sha: "img1", size: 2048 },
    ]);

    const fileBytes = await client.getFileBytes("src/content/blog/alpha-post/cover.png", "img1");
    expect(Array.from(fileBytes?.data ?? [])).toEqual([1, 2, 3]);

    const inspected = await client.inspectExistingArticles("src/content/blog", ["alpha-post"]);
    expect(inspected.folderTitleMap.get("alpha-post")).toBe("Alpha Post");
    expect(inspected.articleMap.get("alpha-post")?.frontmatter).toMatchObject({
      title: "Alpha Post",
      tags: ["astro"],
    });
  });
});
