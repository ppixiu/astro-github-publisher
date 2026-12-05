import { describe, expect, it } from "vitest";
import {
  parseAstroContentConfig,
  parseAstroContentConfigWithImports,
} from "../src/astro/config-parser";

describe("parseAstroContentConfig", () => {
  it("parses Astro 5 content.config.ts with glob loader and ({ image }) => z.object schema", () => {
    const source = `
      import { defineCollection, z } from 'astro:content';
      import { glob } from 'astro/loaders';

      // Blog collection
      const blog = defineCollection({
        loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
        schema: ({ image }) => z.object({
          title: z.string(),
          description: z.string().describe('Article summary'),
          pubDate: z.coerce.date(),
          updatedDate: z.coerce.date().optional(),
          heroImage: image().optional(),
          tags: z.array(z.string()).default([]),
          draft: z.boolean().default(false),
          category: z.enum(['tech', 'life']).optional(),
        }),
      });

      const notes = defineCollection({
        loader: glob({ pattern: '**/*.md', base: 'src/data/notes' }),
        schema: z.object({
          title: z.string(),
        }),
      });

      export const collections = { blog, notes };
    `;

    const result = parseAstroContentConfig(source);
    expect(result.warnings).toEqual([]);
    expect(result.collections).toHaveLength(2);

    const blog = result.collections[0];
    expect(blog.name).toBe("blog");
    expect(blog.directory).toBe("src/content/blog");
    expect(blog.loaderType).toBe("glob");
    expect(blog.pattern).toBe("**/*.{md,mdx}");

    const fieldMap = Object.fromEntries(blog.fields.map((f) => [f.name, f]));
    expect(fieldMap.title).toMatchObject({ type: "string", required: true });
    expect(fieldMap.description).toMatchObject({
      type: "string",
      required: true,
      description: "Article summary",
    });
    expect(fieldMap.pubDate).toMatchObject({ type: "date", required: true });
    expect(fieldMap.updatedDate).toMatchObject({ type: "date", required: false });
    expect(fieldMap.heroImage).toMatchObject({ type: "image", required: false });
    expect(fieldMap.tags).toMatchObject({
      type: "array",
      itemType: "string",
      required: false,
      defaultValue: [],
    });
    expect(fieldMap.draft).toMatchObject({
      type: "boolean",
      required: false,
      defaultValue: false,
    });
    expect(fieldMap.category).toMatchObject({
      type: "enum",
      enumValues: ["tech", "life"],
      required: false,
    });

    const notes = result.collections[1];
    expect(notes.name).toBe("notes");
    expect(notes.directory).toBe("src/data/notes");
  });

  it("parses Astro 4 legacy src/content/config.ts with inline defineCollection and shared schema", () => {
    const source = `
      import { defineCollection, z } from 'astro:content';

      const baseSchema = z.object({
        title: z.string(),
        pubDate: z.date(),
      });

      export const collections = {
        posts: defineCollection({
          type: 'content',
          schema: baseSchema.extend({
            author: z.string().default('Admin'),
          }),
        }),
      };
    `;

    const result = parseAstroContentConfig(source);
    expect(result.collections).toHaveLength(1);
    const posts = result.collections[0];
    expect(posts.name).toBe("posts");
    expect(posts.directory).toBe("src/content/posts");
    expect(posts.loaderType).toBe("legacy");
    expect(posts.fields.map((f) => f.name)).toEqual(["title", "pubDate", "author"]);
    expect(posts.fields[2]).toMatchObject({
      name: "author",
      type: "string",
      required: false,
      defaultValue: "Admin",
    });
  });

  it("resolves cross-file imported schema with custom loader and tsconfig path alias", async () => {
    const entrySource = `
      import { defineCollection } from 'astro:content';
      import { PocketBaseLoader, postSchema } from '~/lib/loader/PocketBaseLoader';

      // 博客集合
      const blog = defineCollection({
        type: 'content_layer',
        loader: PocketBaseLoader({
          url: import.meta.env.POCKETBASE_URL,
          user: import.meta.env.POCKETBASE_USER,
          pwd: import.meta.env.POCKETBASE_PWD,
        }),
        schema: postSchema,
      });

      export const collections = { blog };
    `;

    const tsConfigSource = `{
      // Astro tsconfig
      "extends": "astro/tsconfigs/strict",
      "compilerOptions": {
        "baseUrl": ".",
        "paths": {
          "~/*": ["./src/*"]
        },
      },
    }`;

    const files: Record<string, string> = {
      "src/lib/loader/PocketBaseLoader.ts": `
        import { z } from 'astro:content';
        import { baseMetaSchema } from './baseMeta';

        export const postSchema = baseMetaSchema.extend({
          title: z.string(),
          slug: z.string().optional(),
          tags: z.array(z.string()).default([]),
          published: z.boolean().default(true),
        });
      `,
      "src/lib/loader/baseMeta.ts": `
        import { z } from 'astro:content';
        export const baseMetaSchema = z.object({
          created: z.coerce.date(),
          summary: z.string().optional(),
        });
      `,
    };

    const result = await parseAstroContentConfigWithImports({
      entryPath: "src/content.config.ts",
      entrySource,
      tsConfigSource,
      loadFile: async (repoPath) => files[repoPath] ?? null,
    });

    expect(result.warnings).toEqual([]);
    expect(result.collections).toHaveLength(1);
    const blog = result.collections[0];
    expect(blog.name).toBe("blog");
    expect(blog.loaderType).toBe("custom");
    expect(blog.fields.map((f) => f.name)).toEqual([
      "created",
      "summary",
      "title",
      "slug",
      "tags",
      "published",
    ]);
    const fieldMap = Object.fromEntries(blog.fields.map((f) => [f.name, f]));
    expect(fieldMap.created).toMatchObject({ type: "date", required: true });
    expect(fieldMap.summary).toMatchObject({ type: "string", required: false });
    expect(fieldMap.title).toMatchObject({ type: "string", required: true });
    expect(fieldMap.tags).toMatchObject({
      type: "array",
      itemType: "string",
      required: false,
      defaultValue: [],
    });
    expect(fieldMap.published).toMatchObject({
      type: "boolean",
      required: false,
      defaultValue: true,
    });
  });

  it("resolves re-exported and aliased schemas across barrel modules", async () => {
    const entrySource = `
      import { defineCollection } from 'astro:content';
      import { postSchema as mySchema } from '~/schemas';

      export const collections = {
        blog: defineCollection({
          schema: ({ image }) => mySchema.extend({
            cover: image().optional(),
          }),
        }),
      };
    `;

    const files: Record<string, string> = {
      "src/schemas/index.ts": `export { articleSchema as postSchema } from './article';`,
      "src/schemas/article.ts": `
        import { z } from 'astro:content';
        export const articleSchema = z.object({
          title: z.string(),
          pubDate: z.coerce.date(),
        });
      `,
    };

    const result = await parseAstroContentConfigWithImports({
      entryPath: "src/content.config.ts",
      entrySource,
      loadFile: async (repoPath) => files[repoPath] ?? null,
    });

    expect(result.warnings).toEqual([]);
    expect(result.collections[0].fields.map((f) => f.name)).toEqual([
      "title",
      "pubDate",
      "cover",
    ]);
    expect(result.collections[0].fields[2]).toMatchObject({
      name: "cover",
      type: "image",
      required: false,
    });
  });
});
