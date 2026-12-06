import {
  getLanguage,
  MarkdownView,
  Notice,
  Plugin,
  setTooltip,
  TFile,
  TFolder,
} from "obsidian";
import { OpenAICompatibleClient } from "./ai/openai-client";
import { splitFrontmatterAndBody } from "./frontmatter/smart-mapper";
import { GitHubAstroClient } from "./github/client";
import { getLocaleStrings, type LocaleStrings } from "./i18n";
import type { AttachmentResolver } from "./markdown/astro-converter";
import { DEFAULT_SETTINGS } from "./settings-defaults";
import type { AstroRepoConfig, NoteContext, PluginSettings } from "./types";
import { AstroPublishModal } from "./ui/publish-modal";
import { RemoteArticlesModal } from "./ui/remote-articles-modal";
import { AstroPublisherSettingTab } from "./ui/settings-tab";

const CMD_PUBLISH_ID = "publish-active-note-to-astro-github";
const CMD_REFRESH_ID = "refresh-astro-repo-config";
const CMD_BROWSE_REMOTE_ID = "browse-remote-astro-articles";

export default class AstroGitHubPublisherPlugin extends Plugin {
  settings: PluginSettings = DEFAULT_SETTINGS;
  private ribbonIconEl: HTMLElement | null = null;
  private remoteRibbonIconEl: HTMLElement | null = null;
  private commandsRegistered = false;

  getStrings(): LocaleStrings {
    return getLocaleStrings(this.settings.language, getLanguage());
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

    this.remoteRibbonIconEl = this.addRibbonIcon(
      "download-cloud",
      strings.ribbonBrowseRemote,
      () => {
        this.openRemoteArticlesModal();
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
        } else if (file instanceof TFolder) {
          menu.addItem((item) => {
            item
              .setTitle(this.getStrings().folderMenuImportRemote)
              .setIcon("download-cloud")
              .onClick(() => {
                this.openRemoteArticlesModal(file.path === "/" ? "" : file.path);
              });
          });
        }
      })
    );

    this.addSettingTab(new AstroPublisherSettingTab(this.app, this));
  }

  registerCommands(): void {
    const strings = this.getStrings();

    if (this.commandsRegistered) {
      this.removeCommand(CMD_PUBLISH_ID);
      this.removeCommand(CMD_REFRESH_ID);
      this.removeCommand(CMD_BROWSE_REMOTE_ID);
    }
    this.commandsRegistered = true;

    if (this.ribbonIconEl) {
      setTooltip(this.ribbonIconEl, strings.ribbonPublish);
    }
    if (this.remoteRibbonIconEl) {
      setTooltip(this.remoteRibbonIconEl, strings.ribbonBrowseRemote);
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

    this.addCommand({
      id: CMD_BROWSE_REMOTE_ID,
      name: strings.commandBrowseRemote,
      callback: () => {
        this.openRemoteArticlesModal();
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

  openRemoteArticlesModal(initialLocalFolder?: string): void {
    if (!this.settings.github.token || !this.settings.github.owner || !this.settings.github.repo) {
      new Notice(this.getStrings().noticeConfigureGitHubFirst);
      return;
    }
    new RemoteArticlesModal(this.app, this, initialLocalFolder).open();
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
