import { MarkdownView, Notice, Plugin, TFile } from "obsidian";
import { OpenAICompatibleClient } from "./ai/openai-client";
import { splitFrontmatterAndBody } from "./frontmatter/smart-mapper";
import { GitHubAstroClient } from "./github/client";
import type { AttachmentResolver } from "./markdown/astro-converter";
import { DEFAULT_SETTINGS } from "./settings-defaults";
import type { AstroRepoConfig, NoteContext, PluginSettings } from "./types";
import { AstroPublishModal } from "./ui/publish-modal";
import { AstroPublisherSettingTab } from "./ui/settings-tab";

export default class AstroGitHubPublisherPlugin extends Plugin {
  settings: PluginSettings = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addRibbonIcon("upload-cloud", "发布到 Astro GitHub", () => {
      void this.openPublishModalForActiveNote();
    });

    this.addCommand({
      id: "publish-active-note-to-astro-github",
      name: "Publish current note to Astro GitHub",
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.extension !== "md") {
          return false;
        }
        if (!checking) {
          void this.openPublishModalForFile(activeFile);
        }
        return true;
      },
    });

    this.addCommand({
      id: "refresh-astro-repo-config",
      name: "Detect / refresh Astro repository config",
      callback: () => {
        void (async () => {
          try {
            const config = await this.refreshAstroRepoConfig();
            new Notice(`Astro 配置刷新成功，共发现 ${config.collections.length} 个集合。`);
          } catch (err) {
            new Notice(`刷新失败: ${(err as Error).message}`);
          }
        })();
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension === "md") {
          menu.addItem((item) => {
            item
              .setTitle("发布到 Astro GitHub")
              .setIcon("upload-cloud")
              .onClick(() => {
                void this.openPublishModalForFile(file);
              });
          });
        }
      })
    );

    this.addSettingTab(new AstroPublisherSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<PluginSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      github: {
        ...DEFAULT_SETTINGS.github,
        ...(saved?.github ?? {}),
      },
      ai: {
        ...DEFAULT_SETTINGS.ai,
        ...(saved?.ai ?? {}),
        availableModels: Array.isArray(saved?.ai?.availableModels)
          ? saved.ai.availableModels
          : [],
      },
      publishOptions: {
        ...DEFAULT_SETTINGS.publishOptions,
        ...(saved?.publishOptions ?? {}),
      },
      directoryOverrides: {
        ...(saved?.directoryOverrides ?? {}),
      },
      fieldDescriptions: {
        ...(saved?.fieldDescriptions ?? {}),
      },
      autoFillRules: saved?.autoFillRules ?? DEFAULT_SETTINGS.autoFillRules,
      publishedHistory: {
        ...(saved?.publishedHistory ?? {}),
      },
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  createGitHubClient(): GitHubAstroClient {
    return new GitHubAstroClient(this.settings.github);
  }

  createAIClient(): OpenAICompatibleClient {
    return new OpenAICompatibleClient(this.settings.ai);
  }

  async refreshAstroRepoConfig(): Promise<AstroRepoConfig> {
    const client = this.createGitHubClient();
    if (!this.settings.github.branch) {
      const repoInfo = await client.testConnection();
      this.settings.github.branch = repoInfo.defaultBranch;
    }
    const config = await client.detectAstroRepoConfig();
    this.settings.repoConfig = config;
    if (
      config.collections.length > 0 &&
      !config.collections.some((c) => c.name === this.settings.selectedCollection)
    ) {
      this.settings.selectedCollection = config.collections[0].name;
    }
    await this.saveSettings();
    return config;
  }

  private async openPublishModalForActiveNote(): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const file = view?.file ?? this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new Notice("请先打开一篇 Markdown 笔记后再发布。");
      return;
    }
    await this.openPublishModalForFile(file);
  }

  private createVaultAttachmentResolver(): AttachmentResolver {
    return {
      resolve: async (refPath: string, sourceFilePath: string) => {
        const target = this.app.metadataCache.getFirstLinkpathDest(
          refPath,
          sourceFilePath
        );
        if (!target || target.extension === "md") {
          return null;
        }
        const buffer = await this.app.vault.readBinary(target);
        return {
          vaultPath: target.path,
          fileName: target.name,
          data: new Uint8Array(buffer),
        };
      },
    };
  }

  private async openPublishModalForFile(file: TFile): Promise<void> {
    if (!this.settings.github.token || !this.settings.github.owner || !this.settings.github.repo) {
      new Notice("请先在插件设置中配置 GitHub Token、仓库所有者和仓库名称。");
      return;
    }

    const rawContent = await this.app.vault.read(file);
    const { frontmatter: parsedFm, body } = splitFrontmatterAndBody(rawContent);
    const cachedFm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const frontmatter: Record<string, unknown> = {
      ...parsedFm,
      ...(cachedFm ?? {}),
    };
    delete frontmatter.position;

    const noteContext: NoteContext = {
      filePath: file.path,
      fileName: file.basename,
      rawContent,
      body,
      frontmatter,
      createdAt: file.stat.ctime,
      modifiedAt: file.stat.mtime,
    };

    const modal = new AstroPublishModal(
      this.app,
      this,
      file,
      noteContext,
      this.createVaultAttachmentResolver()
    );
    modal.open();
  }
}
