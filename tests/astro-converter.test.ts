import { describe, expect, it } from "vitest";
import {
  convertNoteToAstroMarkdown,
  type AttachmentResolver,
} from "../src/markdown/astro-converter";
import { DEFAULT_SETTINGS } from "../src/settings-defaults";
import type { AstroSchemaField } from "../src/types";

describe("convertNoteToAstroMarkdown", () => {
  const resolver: AttachmentResolver = {
    resolve: async (refPath) => {
      if (refPath.includes("hero.png")) {
        return {
          vaultPath: "Attachments/My Hero.png",
          fileName: "My Hero.png",
          data: new Uint8Array([1, 2, 3]),
        };
      }
      if (refPath.includes("diagram")) {
        return {
          vaultPath: "Assets/diagram 01.png",
          fileName: "diagram 01.png",
          data: new Uint8Array([4, 5, 6]),
        };
      }
      if (refPath.includes("spec.pdf")) {
        return {
          vaultPath: "Docs/spec sheet.pdf",
          fileName: "spec sheet.pdf",
          data: new Uint8Array([7, 8]),
        };
      }
      return null;
    },
  };

  it("converts Obsidian syntax to Astro markdown, bundles attachments, and preserves code blocks", async () => {
    const schemaFields: AstroSchemaField[] = [
      { name: "title", type: "string", required: true },
      { name: "heroImage", type: "image", required: false },
    ];

    const body = `%% secret comment %%
Here is ==highlighted text== and a [[Other Note|custom link]] ^block123

> [!tip] Useful Tip
> Callout body line

![[hero.png|Cover|400]]
![Arch](<diagram 01.png>)
![[spec.pdf|Download Spec]]
![External](https://example.com/pic.png)

\`\`\`markdown
![[hero.png]]
%% keep inside code %%
==keep inside code==
\`\`\`
`;

    const result = await convertNoteToAstroMarkdown({
      body,
      sourceFilePath: "Blog/Post.md",
      frontmatter: {
        title: "Astro Test",
        heroImage: "[[hero.png]]",
      },
      schemaFields,
      options: DEFAULT_SETTINGS.publishOptions,
      resolver,
    });

    expect(result.warnings).toEqual([]);
    expect(result.attachments).toHaveLength(3);
    expect(result.frontmatter.heroImage).toBe("./my-hero.png");

    expect(result.markdown).toContain("title: Astro Test");
    expect(result.markdown).toContain("heroImage: ./my-hero.png");
    expect(result.markdown).toContain("<mark>highlighted text</mark>");
    expect(result.markdown).toContain("custom link");
    expect(result.markdown).not.toContain("^block123");
    expect(result.markdown).not.toContain("secret comment");
    expect(result.markdown).toContain("> **Tip: Useful Tip**");
    expect(result.markdown).toContain("![Cover](./my-hero.png)");
    expect(result.markdown).toContain("![Arch](./diagram-01.png)");
    expect(result.markdown).toContain("[Download Spec](./spec-sheet.pdf)");
    expect(result.markdown).toContain("![External](https://example.com/pic.png)");

    // Code block content remains untouched
    expect(result.markdown).toContain("%% keep inside code %%");
    expect(result.markdown).toContain("==keep inside code==");
  });
});
