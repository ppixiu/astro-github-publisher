import {
  getLanguage,
  MarkdownView,
  moment,
  Notice,
  Plugin,
  setTooltip,
  TFile,
} from "obsidian";
import { OpenAICompatibleClient } from "./ai/openai-client";
import { splitFrontmatterAndBody } from "./frontmatter/smart-mapper";
import { GitHubAstroClient } from "./github/client";
import { getLocaleStrings, type LocaleStrings } from "./i18n";
import type { AttachmentResolver } from "./markdown/astro-converter";
import { DEFAULT_SETTINGS } from "./settings-defaults";
import type { AstroRepoConfig, NoteContext, PluginSettings } from "./types";
import { AstroPublishModal } from "./ui/publish-modal";
import { AstroPublisherSettingTab } from "./ui/settings-tab";

const CMD_PUBLISH_ID = "publish-active-note-to-astro-github";
const CMD_REFRESH_ID = "refresh-astro-repo-config";

export default class AstroGitHubPublisherPlugin extends Plugin {
  settings: PluginSettings = DEFAULT_SETTINGS;
  private ribbonIconEl: HTMLElement | null = null;

  getStrings(): LocaleStrings {
    const appLang =
      typeof getLanguage === "function" ? getLanguage() : moment.locale();
    return getLocaleStrings(this.settings.language, appLang);
  }

  async onload(): Promise<void> {
    await this.loadSettings();

    const strings = this.getStrings();
    this.ribbonIconEl = this.addRibbonIcon(
      "upload-cloud",
      strings.ribbonPublish,
      () => {
        void this.openPublishModalForActiveNote();
      }
    );

    this.registerCommands();

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && file.extension === "md") {
          menu.addItem((item) => {
            item
              .setTitle(this.getStrings().fileMenuPublish)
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

  registerCommands(): void {
    const strings = this.getStrings();

    if (typeof this.removeCommand === "function") {
      this.removeCommand(CMD_PUBLISH_ID);
      this.removeCommand(CMD_REFRESH_ID);
    }

    if (this.ribbonIconEl) {
      setTooltip(this.ribbonIconEl, strings.ribbonPublish);
    }

    this.addCommand({
      id: CMD_PUBLISH_ID,
      name: strings.commandPublishNote,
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
      id: CMD_REFRESH_ID,
      name: strings.commandRefreshConfig,
      callback: () => {
        void (async () => {
          const s = this.getStrings();
          try {
            const config = await this.refreshAstroRepoConfig();
            new Notice(s.noticeConfigRefreshed(config.collections.length));
          } catch (err) {
            new Notice(s.noticeRefreshFailed((err as Error).message));
          }
        })();
      },
    });
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<PluginSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      language: saved?.language ?? DEFAULT_SETTINGS.language,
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
      new Notice(this.getStrings().noticeOpenMarkdownFirst);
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
      new Notice(this.getStrings().noticeConfigureGitHubFirst);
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
