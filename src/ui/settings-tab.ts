import {
  App,
  Notice,
  PluginSettingTab,
  Setting,
  type SettingDefinitionItem,
} from "obsidian";
import { DEFAULT_AUTO_FILL_RULES } from "../settings-defaults";
import type AstroGitHubPublisherPlugin from "../main";
import type {
  AstroCollectionDef,
  AutoFillRule,
  AutoFillSourceType,
  LanguageSetting,
  ReasoningEffort,
} from "../types";

export class AstroPublisherSettingTab extends PluginSettingTab {
  private collectionDetailsEl: HTMLElement | null = null;
  private rulesListEl: HTMLElement | null = null;
  private aiModelSectionEl: HTMLElement | null = null;

  constructor(app: App, private readonly plugin: AstroGitHubPublisherPlugin) {
    super(app, plugin);
  }

  /**
   * Declarative settings API (Obsidian 1.13.0+) for native settings search and rendering.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const t = this.plugin.getStrings();
    const repoConfig = this.plugin.settings.repoConfig;
    const hasCollections = Boolean(repoConfig && repoConfig.collections.length > 0);

    return [
      {
        type: "group",
        id: "general-language",
        heading: t.sectionGeneralHeading,
        items: [
          {
            name: t.languageName,
            desc: t.languageDesc,
            aliases: ["language", "locale", "chinese", "english", "语言", "中文", "英文"],
            control: {
              type: "dropdown",
              key: "language",
              options: t.languageOptions,
            },
          },
        ],
      },
      {
        type: "group",
        id: "github-config",
        heading: t.sectionGitHubHeading,
        items: [
          {
            name: t.tokenName,
            desc: t.tokenDesc,
            aliases: ["token", "pat", "github"],
            render: (setting) => {
              setting.addText((text) => {
                text.inputEl.type = "password";
                text
                  .setPlaceholder(t.tokenPlaceholder)
                  .setValue(this.plugin.settings.github.token)
                  .onChange((value) => {
                    this.plugin.settings.github.token = value.trim();
                    void this.plugin.saveSettings();
                  });
              });
            },
          },
          {
            name: t.ownerName,
            desc: t.ownerDesc,
            control: {
              type: "text",
              key: "github.owner",
              placeholder: "octocat",
            },
          },
          {
            name: t.repoName,
            desc: t.repoDesc,
            control: {
              type: "text",
              key: "github.repo",
              placeholder: "my-astro-blog",
            },
          },
          {
            name: t.branchName,
            desc: t.branchDesc,
            control: {
              type: "text",
              key: "github.branch",
              placeholder: "main",
            },
          },
          {
            name: t.connTestName,
            desc: t.connTestDesc,
            aliases: ["test", "detect", "astro"],
            render: (setting) => {
              this.attachGitHubActionButtons(setting);
            },
          },
        ],
      },
      {
        type: "group",
        id: "astro-collections",
        heading: t.sectionAstroHeading,
        items: [
          {
            name: t.repoStatusItemName,
            searchable: false,
            render: (setting) => {
              setting.settingEl.empty();
              setting.settingEl.addClass("astro-pub-full-row");
              this.renderRepoStatusBox(setting.settingEl);
            },
          },
          {
            name: t.defaultCollectionName,
            desc: t.defaultCollectionDesc,
            visible: () => hasCollections,
            render: (setting) => {
              this.attachCollectionSelector(setting);
            },
          },
          {
            name: t.collectionDetailsItemName,
            desc: t.collectionDetailsItemDesc,
            aliases: ["schema", "frontmatter", "directory"],
            visible: () => hasCollections,
            render: (setting) => {
              setting.settingEl.empty();
              setting.settingEl.addClass("astro-pub-full-row");
              this.collectionDetailsEl = setting.settingEl.createDiv();
              this.refreshCollectionDetails();
            },
          },
        ],
      },
      {
        type: "group",
        id: "autofill-rules",
        heading: t.sectionRulesHeading,
        items: [
          {
            name: t.rulesItemName,
            desc: t.rulesItemDesc,
            aliases: ["rules", "autofill", "pinyin", "slug"],
            render: (setting) => {
              setting.settingEl.empty();
              setting.settingEl.addClass("astro-pub-full-row");
              setting.settingEl.createDiv({
                cls: "setting-item-description astro-pub-block-desc",
                text: t.rulesSectionIntro,
              });
              this.rulesListEl = setting.settingEl.createDiv({
                cls: "astro-pub-rules-list",
              });
              this.refreshRulesList();
              const actionsWrap = setting.settingEl.createDiv();
              this.attachRulesActionButtons(new Setting(actionsWrap));
            },
          },
        ],
      },
      {
        type: "group",
        id: "ai-settings",
        heading: t.sectionAIHeading,
        items: [
          {
            name: t.aiBaseUrlName,
            desc: t.aiBaseUrlDesc,
            control: {
              type: "text",
              key: "ai.baseUrl",
              placeholder: "https://api.openai.com/v1",
            },
          },
          {
            name: t.aiApiKeyName,
            desc: t.aiApiKeyDesc,
            aliases: ["openai", "apikey"],
            render: (setting) => {
              setting.addText((text) => {
                text.inputEl.type = "password";
                text
                  .setPlaceholder("sk-xxxxxxxxxxxx")
                  .setValue(this.plugin.settings.ai.apiKey)
                  .onChange((val) => {
                    this.plugin.settings.ai.apiKey = val.trim();
                    void this.plugin.saveSettings();
                  });
              });
            },
          },
          {
            name: t.aiModelName,
            desc: t.aiModelDesc,
            aliases: ["model", "gpt", "deepseek"],
            render: (setting) => {
              setting.settingEl.empty();
              setting.settingEl.addClass("astro-pub-full-row");
              this.aiModelSectionEl = setting.settingEl.createDiv();
              this.refreshAIModelControls();
            },
          },
          {
            name: t.aiReasoningName,
            desc: t.aiReasoningDesc,
            control: {
              type: "dropdown",
              key: "ai.reasoningEffort",
              options: t.aiReasoningOptions,
            },
          },
        ],
      },
      {
        type: "group",
        id: "publish-options",
        heading: t.sectionPublishHeading,
        items: [
          {
            name: t.preserveExtraName,
            desc: t.preserveExtraDesc,
            control: {
              type: "toggle",
              key: "publishOptions.preserveExtraFrontmatter",
            },
          },
          {
            name: t.cleanupStaleName,
            desc: t.cleanupStaleDesc,
            control: {
              type: "toggle",
              key: "publishOptions.cleanupStaleAttachments",
            },
          },
          {
            name: t.slugModeName,
            desc: t.slugModeDesc,
            control: {
              type: "dropdown",
              key: "publishOptions.slugMode",
              options: t.slugModeOptions,
            },
          },
          {
            name: t.includeHashName,
            desc: t.includeHashDesc,
            control: {
              type: "toggle",
              key: "publishOptions.includeHashSuffix",
            },
          },
          {
            name: t.calloutModeName,
            desc: t.calloutModeDesc,
            control: {
              type: "dropdown",
              key: "publishOptions.calloutMode",
              options: t.calloutModeOptions,
            },
          },
          {
            name: t.commitTemplateName,
            desc: t.commitTemplateDesc,
            control: {
              type: "text",
              key: "publishOptions.commitMessageTemplate",
              placeholder: "publish: {{collection}}/{{slug}} ({{title}})",
            },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    const s = this.plugin.settings;
    switch (key) {
      case "language":
        return s.language;
      case "github.owner":
        return s.github.owner;
      case "github.repo":
        return s.github.repo;
      case "github.branch":
        return s.github.branch;
      case "ai.baseUrl":
        return s.ai.baseUrl;
      case "ai.model":
        return s.ai.model;
      case "ai.reasoningEffort":
        return s.ai.reasoningEffort;
      case "publishOptions.preserveExtraFrontmatter":
        return s.publishOptions.preserveExtraFrontmatter;
      case "publishOptions.cleanupStaleAttachments":
        return s.publishOptions.cleanupStaleAttachments;
      case "publishOptions.slugMode":
        return s.publishOptions.slugMode;
      case "publishOptions.includeHashSuffix":
        return s.publishOptions.includeHashSuffix;
      case "publishOptions.calloutMode":
        return s.publishOptions.calloutMode;
      case "publishOptions.commitMessageTemplate":
        return s.publishOptions.commitMessageTemplate;
      default:
        return undefined;
    }
  }

  setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    let languageChanged = false;
    switch (key) {
      case "language": {
        const nextLang = String(value ?? "auto") as LanguageSetting;
        if (s.language !== nextLang) {
          s.language = nextLang;
          languageChanged = true;
        }
        break;
      }
      case "github.owner":
        s.github.owner = String(value ?? "").trim();
        break;
      case "github.repo":
        s.github.repo = String(value ?? "").trim();
        break;
      case "github.branch":
        s.github.branch = String(value ?? "").trim();
        break;
      case "ai.baseUrl":
        s.ai.baseUrl = String(value ?? "").trim();
        break;
      case "ai.model":
        s.ai.model = String(value ?? "").trim();
        break;
      case "ai.reasoningEffort":
        s.ai.reasoningEffort = String(value ?? "none") as ReasoningEffort;
        break;
      case "publishOptions.preserveExtraFrontmatter":
        s.publishOptions.preserveExtraFrontmatter = Boolean(value);
        break;
      case "publishOptions.cleanupStaleAttachments":
        s.publishOptions.cleanupStaleAttachments = Boolean(value);
        break;
      case "publishOptions.slugMode":
        s.publishOptions.slugMode = String(value ?? "preserve") as "preserve" | "pinyin";
        break;
      case "publishOptions.includeHashSuffix":
        s.publishOptions.includeHashSuffix = Boolean(value);
        break;
      case "publishOptions.calloutMode":
        s.publishOptions.calloutMode = String(value ?? "blockquote") as
          | "blockquote"
          | "gfm-alert"
          | "keep";
        break;
      case "publishOptions.commitMessageTemplate":
        s.publishOptions.commitMessageTemplate =
          String(value ?? "").trim() || "publish: {{collection}}/{{slug}} ({{title}})";
        break;
    }

    const savePromise = this.plugin.saveSettings();
    if (languageChanged) {
      this.plugin.registerCommands();
      window.requestAnimationFrame(() => {
        this.refreshTab();
      });
    }
    return savePromise;
  }

  /**
   * Imperative fallback for Obsidian versions older than 1.13.0.
   */
  display(): void {
    this.renderLegacyTab();
  }

  private refreshTab(): void {
    if (typeof this.update === "function" && this.settingItems?.length > 0) {
      this.update();
    } else {
      this.renderLegacyTab();
    }
  }

  private renderLegacyTab(): void {
    const { containerEl } = this;
    const t = this.plugin.getStrings();
    const prevScrollTop = containerEl.scrollTop;

    containerEl.empty();
    containerEl.addClass("astro-pub-settings");

    new Setting(containerEl).setName(t.settingsTitle).setHeading();

    this.renderGeneralSection(containerEl);
    this.renderGitHubSection(containerEl);
    this.renderAstroConfigSection(containerEl);
    this.renderAutoFillRulesSection(containerEl);
    this.renderAISection(containerEl);
    this.renderPublishOptionsSection(containerEl);

    if (prevScrollTop > 0) {
      window.requestAnimationFrame(() => {
        containerEl.scrollTop = prevScrollTop;
      });
    }
  }

  private renderGeneralSection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionGeneralHeading).setHeading();

    new Setting(containerEl)
      .setName(t.languageName)
      .setDesc(t.languageDesc)
      .addDropdown((dd) => {
        for (const [val, label] of Object.entries(t.languageOptions)) {
          dd.addOption(val, label);
        }
        dd.setValue(this.plugin.settings.language);
        dd.onChange((val) => {
          this.plugin.settings.language = val as LanguageSetting;
          void this.plugin.saveSettings();
          this.plugin.registerCommands();
          this.refreshTab();
        });
      });
  }

  private attachGitHubActionButtons(setting: Setting): void {
    const t = this.plugin.getStrings();
    setting
      .addButton((btn) =>
        btn.setButtonText(t.btnTestConnection).onClick(() => {
          void (async () => {
            const s = this.plugin.getStrings();
            btn.setDisabled(true);
            btn.setButtonText(s.btnTesting);
            try {
              const client = this.plugin.createGitHubClient();
              const info = await client.testConnection();
              if (!this.plugin.settings.github.branch) {
                this.plugin.settings.github.branch = info.defaultBranch;
                await this.plugin.saveSettings();
              }
              new Notice(
                s.noticeConnSuccess(info.fullName, info.defaultBranch, info.canPush)
              );
              this.refreshTab();
            } catch (err) {
              new Notice(s.noticeConnFailed((err as Error).message));
            } finally {
              btn.setDisabled(false);
              btn.setButtonText(s.btnTestConnection);
            }
          })();
        })
      )
      .addButton((btn) =>
        btn
          .setCta()
          .setButtonText(t.btnDetectConfig)
          .onClick(() => {
            void (async () => {
              const s = this.plugin.getStrings();
              btn.setDisabled(true);
              btn.setButtonText(s.btnDetecting);
              try {
                const config = await this.plugin.refreshAstroRepoConfig();
                new Notice(s.noticeDetectSuccess(config.collections.length));
                this.refreshTab();
              } catch (err) {
                new Notice(s.noticeDetectFailed((err as Error).message));
              } finally {
                btn.setDisabled(false);
                btn.setButtonText(s.btnDetectConfig);
              }
            })();
          })
      );
  }

  private renderRepoStatusBox(parent: HTMLElement): void {
    const t = this.plugin.getStrings();
    const repoConfig = this.plugin.settings.repoConfig;
    if (!repoConfig) {
      const emptyBox = parent.createDiv({ cls: "astro-pub-info-box" });
      emptyBox.setText(t.repoNotDetectedYet);
      return;
    }

    const statusBox = parent.createDiv({ cls: "astro-pub-info-box" });
    statusBox.createDiv({
      text: t.repoStatusLine(repoConfig.isAstroRepo, repoConfig.contentConfigPath),
    });
    if (repoConfig.warnings.length > 0) {
      statusBox.createDiv({
        cls: "astro-pub-warn-text",
        text: `${t.repoWarningsPrefix}: ${repoConfig.warnings.join("; ")}`,
      });
    }
  }

  private attachCollectionSelector(setting: Setting): void {
    const repoConfig = this.plugin.settings.repoConfig;
    if (!repoConfig || repoConfig.collections.length === 0) return;

    const selectedName =
      this.plugin.settings.selectedCollection &&
      repoConfig.collections.some((c) => c.name === this.plugin.settings.selectedCollection)
        ? this.plugin.settings.selectedCollection
        : repoConfig.collections[0].name;

    if (selectedName !== this.plugin.settings.selectedCollection) {
      this.plugin.settings.selectedCollection = selectedName;
      void this.plugin.saveSettings();
    }

    setting.addDropdown((dropdown) => {
      for (const col of repoConfig.collections) {
        dropdown.addOption(col.name, `${col.name} (${col.directory})`);
      }
      dropdown.setValue(selectedName);
      dropdown.onChange((value) => {
        this.plugin.settings.selectedCollection = value;
        void this.plugin.saveSettings();
        this.refreshCollectionDetails();
      });
    });
  }

  private attachRulesActionButtons(setting: Setting): void {
    const t = this.plugin.getStrings();
    setting
      .addButton((btn) =>
        btn
          .setCta()
          .setButtonText(t.btnAddRule)
          .onClick(() => {
            this.plugin.settings.autoFillRules.push({
              id: `rule-${Date.now()}`,
              collectionName: "*",
              targetField: "",
              sourceType: "frontmatter",
              sourceValue: "",
              overwriteExisting: false,
              enabled: true,
            });
            void this.plugin.saveSettings();
            this.refreshRulesList();
          })
      )
      .addButton((btn) =>
        btn.setButtonText(t.btnResetRules).onClick(() => {
          this.plugin.settings.autoFillRules = DEFAULT_AUTO_FILL_RULES.map((r) => ({
            ...r,
          }));
          void this.plugin.saveSettings();
          this.refreshRulesList();
        })
      );
  }

  private attachAIModelControls(setting: Setting): void {
    const t = this.plugin.getStrings();
    setting.settingEl.addClass("astro-pub-model-row");
    const availableModels = this.plugin.settings.ai.availableModels;
    const currentModel = this.plugin.settings.ai.model;

    if (availableModels.length > 0) {
      setting.addDropdown((dd) => {
        dd.addOption("", t.aiModelSelectPlaceholder);
        for (const m of availableModels) {
          dd.addOption(m, m);
        }
        dd.setValue(availableModels.includes(currentModel) ? currentModel : "");
        dd.onChange((val) => {
          if (val) {
            this.plugin.settings.ai.model = val;
            void this.plugin.saveSettings();
            this.refreshAIModelControls();
          }
        });
      });
    }

    setting.addText((text) =>
      text
        .setPlaceholder(t.aiModelInputPlaceholder)
        .setValue(currentModel)
        .onChange((val) => {
          this.plugin.settings.ai.model = val.trim();
          void this.plugin.saveSettings();
        })
    );

    setting.addButton((btn) =>
      btn.setButtonText(t.btnFetchModels).onClick(() => {
        void (async () => {
          const s = this.plugin.getStrings();
          btn.setDisabled(true);
          btn.setButtonText(s.btnFetchingModels);
          try {
            const client = this.plugin.createAIClient();
            const models = await client.fetchModels();
            this.plugin.settings.ai.availableModels = models;
            if (!this.plugin.settings.ai.model && models.length > 0) {
              this.plugin.settings.ai.model = models[0];
            }
            await this.plugin.saveSettings();
            this.refreshAIModelControls();
            new Notice(s.noticeModelsFetched(models.length));
          } catch (err) {
            new Notice((err as Error).message);
          } finally {
            btn.setDisabled(false);
            btn.setButtonText(s.btnFetchModels);
          }
        })();
      })
    );
  }

  private renderGitHubSection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionGitHubHeading).setHeading();

    new Setting(containerEl)
      .setName(t.tokenName)
      .setDesc(t.tokenDesc)
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder(t.tokenPlaceholder)
          .setValue(this.plugin.settings.github.token)
          .onChange((value) => {
            this.plugin.settings.github.token = value.trim();
            void this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName(t.ownerName)
      .setDesc(t.ownerDesc)
      .addText((text) =>
        text
          .setPlaceholder("octocat")
          .setValue(this.plugin.settings.github.owner)
          .onChange((value) => {
            this.plugin.settings.github.owner = value.trim();
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.repoName)
      .setDesc(t.repoDesc)
      .addText((text) =>
        text
          .setPlaceholder("my-astro-blog")
          .setValue(this.plugin.settings.github.repo)
          .onChange((value) => {
            this.plugin.settings.github.repo = value.trim();
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.branchName)
      .setDesc(t.branchDesc)
      .addText((text) =>
        text
          .setPlaceholder("main")
          .setValue(this.plugin.settings.github.branch)
          .onChange((value) => {
            this.plugin.settings.github.branch = value.trim();
            void this.plugin.saveSettings();
          })
      );

    const connSetting = new Setting(containerEl)
      .setName(t.connTestName)
      .setDesc(t.connTestDesc);
    this.attachGitHubActionButtons(connSetting);
  }

  private renderAstroConfigSection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionAstroHeading).setHeading();
    this.renderRepoStatusBox(containerEl);

    const repoConfig = this.plugin.settings.repoConfig;
    if (!repoConfig || repoConfig.collections.length === 0) {
      return;
    }

    const colSetting = new Setting(containerEl)
      .setName(t.defaultCollectionName)
      .setDesc(t.defaultCollectionDesc);
    this.attachCollectionSelector(colSetting);

    this.collectionDetailsEl = containerEl.createDiv();
    this.refreshCollectionDetails();
  }

  private refreshCollectionDetails(): void {
    if (!this.collectionDetailsEl) return;
    this.collectionDetailsEl.empty();

    const repoConfig = this.plugin.settings.repoConfig;
    if (!repoConfig || repoConfig.collections.length === 0) return;

    const activeCollection =
      repoConfig.collections.find(
        (c) => c.name === this.plugin.settings.selectedCollection
      ) ?? repoConfig.collections[0];

    this.renderCollectionDetails(this.collectionDetailsEl, activeCollection);
  }

  private renderCollectionDetails(
    containerEl: HTMLElement,
    col: AstroCollectionDef
  ): void {
    const t = this.plugin.getStrings();
    const override = this.plugin.settings.directoryOverrides[col.name] ?? "";
    new Setting(containerEl)
      .setName(t.dirOverrideName)
      .setDesc(t.dirOverrideDesc(col.directory, col.loaderType))
      .addText((text) =>
        text
          .setPlaceholder(col.directory)
          .setValue(override)
          .onChange((value) => {
            const clean = value.trim().replace(/^\/+|\/+$/g, "");
            if (clean) {
              this.plugin.settings.directoryOverrides[col.name] = clean;
            } else {
              delete this.plugin.settings.directoryOverrides[col.name];
            }
            void this.plugin.saveSettings();
          })
      );

    const schemaWrapper = containerEl.createDiv({ cls: "astro-pub-schema-table-wrap" });
    schemaWrapper.createDiv({
      cls: "astro-pub-subheading",
      text: t.schemaFieldsHeading(col.fields.length),
    });

    if (col.fields.length === 0) {
      schemaWrapper.createEl("p", {
        cls: "setting-item-description",
        text: t.noSchemaFieldsDesc,
      });
      return;
    }

    const table = schemaWrapper.createEl("table", { cls: "astro-pub-schema-table" });
    const thead = table.createEl("thead");
    const headRow = thead.createEl("tr");
    for (const h of t.schemaTableHeaders) {
      headRow.createEl("th", { text: h });
    }

    const tbody = table.createEl("tbody");
    for (const field of col.fields) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: field.name, cls: "col-name" });
      tr.createEl("td", {
        cls: "col-type",
        text: field.enumValues
          ? `enum(${field.enumValues.join("|")})`
          : field.itemType
            ? `array<${field.itemType}>`
            : field.type,
      });
      tr.createEl("td", {
        text: field.required ? t.requiredYes : t.requiredNo,
        cls: "col-req",
      });
      tr.createEl("td", {
        cls: "col-default",
        text:
          field.defaultValue !== undefined ? JSON.stringify(field.defaultValue) : "-",
      });

      const descTd = tr.createEl("td", { cls: "col-desc" });
      const currentDesc =
        this.plugin.settings.fieldDescriptions[col.name]?.[field.name] ??
        field.description ??
        "";
      const descInput = descTd.createEl("input", {
        type: "text",
        cls: "astro-pub-desc-input",
        placeholder: field.description
          ? t.schemaDescPlaceholderFromZod(field.description)
          : t.schemaDescPlaceholderDefault,
        value: currentDesc,
      });
      descInput.addEventListener("change", () => {
        const val = descInput.value.trim();
        if (!this.plugin.settings.fieldDescriptions[col.name]) {
          this.plugin.settings.fieldDescriptions[col.name] = {};
        }
        if (val) {
          this.plugin.settings.fieldDescriptions[col.name][field.name] = val;
        } else {
          delete this.plugin.settings.fieldDescriptions[col.name][field.name];
        }
        void this.plugin.saveSettings();
      });

      const actionTd = tr.createEl("td", { cls: "col-action" });
      const addRuleBtn = actionTd.createEl("button", { text: t.btnAddAutoRule });
      addRuleBtn.addEventListener("click", () => {
        const defaultSourceType: AutoFillSourceType =
          field.type === "date"
            ? "currentDate"
            : field.name.toLowerCase() === "id" || field.name.toLowerCase() === "slug"
              ? "pinyinSlug"
              : "frontmatter";
        const defaultSourceVal =
          defaultSourceType === "currentDate"
            ? "YYYY-MM-DD"
            : defaultSourceType === "pinyinSlug"
              ? ""
              : field.name;

        this.plugin.settings.autoFillRules.push({
          id: `rule-${Date.now()}`,
          collectionName: col.name,
          targetField: field.name,
          sourceType: defaultSourceType,
          sourceValue: defaultSourceVal,
          overwriteExisting: false,
          enabled: true,
        });
        void this.plugin.saveSettings();
        this.refreshRulesList();
        new Notice(this.plugin.getStrings().noticeRuleAdded(field.name));
      });
    }
  }

  private renderAutoFillRulesSection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionRulesHeading).setHeading();
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: t.rulesSectionIntro,
    });

    this.rulesListEl = containerEl.createDiv({ cls: "astro-pub-rules-list" });
    this.refreshRulesList();

    this.attachRulesActionButtons(new Setting(containerEl));
  }

  private refreshRulesList(): void {
    if (!this.rulesListEl) return;
    this.rulesListEl.empty();

    const collections = this.plugin.settings.repoConfig?.collections ?? [];
    for (let idx = 0; idx < this.plugin.settings.autoFillRules.length; idx++) {
      const rule = this.plugin.settings.autoFillRules[idx];
      this.renderRuleRow(this.rulesListEl, rule, idx, collections);
    }
  }

  private renderRuleRow(
    parent: HTMLElement,
    rule: AutoFillRule,
    index: number,
    collections: AstroCollectionDef[]
  ): void {
    const t = this.plugin.getStrings();
    const row = parent.createDiv({ cls: "astro-pub-rule-row" });

    const scopeSelect = row.createEl("select", {
      title: t.ruleScopeTitle,
      cls: "astro-pub-rule-scope",
    });
    scopeSelect.createEl("option", { value: "*", text: t.ruleAllCollections });
    for (const c of collections) {
      scopeSelect.createEl("option", { value: c.name, text: c.name });
    }
    scopeSelect.value = rule.collectionName;
    scopeSelect.addEventListener("change", () => {
      rule.collectionName = scopeSelect.value;
      void this.plugin.saveSettings();
    });

    const targetInput = row.createEl("input", {
      type: "text",
      cls: "astro-pub-rule-target",
      placeholder: t.ruleTargetPlaceholder,
      value: rule.targetField,
    });
    targetInput.addEventListener("change", () => {
      rule.targetField = targetInput.value.trim();
      void this.plugin.saveSettings();
    });

    const sourceSelect = row.createEl("select", {
      title: t.ruleSourceTitle,
      cls: "astro-pub-rule-source",
    });
    for (const [k, label] of Object.entries(t.sourceTypeLabels)) {
      sourceSelect.createEl("option", { value: k, text: label });
    }
    sourceSelect.value = rule.sourceType;

    const valInput = row.createEl("input", {
      type: "text",
      cls: "astro-pub-rule-value",
      placeholder: t.sourceValuePlaceholders[rule.sourceType] ?? "",
      value: rule.sourceValue,
    });

    sourceSelect.addEventListener("change", () => {
      rule.sourceType = sourceSelect.value as AutoFillSourceType;
      valInput.placeholder =
        this.plugin.getStrings().sourceValuePlaceholders[rule.sourceType] ?? "";
      void this.plugin.saveSettings();
    });

    valInput.addEventListener("change", () => {
      rule.sourceValue = valInput.value;
      void this.plugin.saveSettings();
    });

    const actions = row.createDiv({ cls: "astro-pub-rule-actions" });

    const overwriteLabel = actions.createEl("label", {
      cls: "astro-pub-inline-check",
      title: t.ruleOverwriteTitle,
    });
    const overwriteCb = overwriteLabel.createEl("input", { type: "checkbox" });
    overwriteCb.checked = rule.overwriteExisting;
    overwriteLabel.createSpan({ text: t.ruleOverwriteLabel });
    overwriteCb.addEventListener("change", () => {
      rule.overwriteExisting = overwriteCb.checked;
      void this.plugin.saveSettings();
    });

    const enabledLabel = actions.createEl("label", { cls: "astro-pub-inline-check" });
    const enabledCb = enabledLabel.createEl("input", { type: "checkbox" });
    enabledCb.checked = rule.enabled;
    enabledLabel.createSpan({ text: t.ruleEnabledLabel });
    enabledCb.addEventListener("change", () => {
      rule.enabled = enabledCb.checked;
      void this.plugin.saveSettings();
    });

    const delBtn = actions.createEl("button", {
      text: t.btnDeleteRule,
      cls: "mod-warning",
    });
    delBtn.addEventListener("click", () => {
      this.plugin.settings.autoFillRules.splice(index, 1);
      void this.plugin.saveSettings();
      this.refreshRulesList();
    });
  }

  private renderAISection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionAIHeading).setHeading();

    new Setting(containerEl)
      .setName(t.aiBaseUrlName)
      .setDesc(t.aiBaseUrlDesc)
      .addText((text) =>
        text
          .setPlaceholder("https://api.openai.com/v1")
          .setValue(this.plugin.settings.ai.baseUrl)
          .onChange((val) => {
            this.plugin.settings.ai.baseUrl = val.trim();
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.aiApiKeyName)
      .setDesc(t.aiApiKeyDesc)
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("sk-xxxxxxxxxxxx")
          .setValue(this.plugin.settings.ai.apiKey)
          .onChange((val) => {
            this.plugin.settings.ai.apiKey = val.trim();
            void this.plugin.saveSettings();
          });
      });

    this.aiModelSectionEl = containerEl.createDiv();
    this.refreshAIModelControls();

    new Setting(containerEl)
      .setName(t.aiReasoningName)
      .setDesc(t.aiReasoningDesc)
      .addDropdown((dd) => {
        for (const [val, label] of Object.entries(t.aiReasoningOptions)) {
          dd.addOption(val, label);
        }
        dd.setValue(this.plugin.settings.ai.reasoningEffort);
        dd.onChange((val) => {
          this.plugin.settings.ai.reasoningEffort = val as ReasoningEffort;
          void this.plugin.saveSettings();
        });
      });
  }

  private refreshAIModelControls(): void {
    if (!this.aiModelSectionEl) return;
    const t = this.plugin.getStrings();
    this.aiModelSectionEl.empty();
    const modelSetting = new Setting(this.aiModelSectionEl)
      .setName(t.aiModelName)
      .setDesc(t.aiModelDesc);
    this.attachAIModelControls(modelSetting);
  }

  private renderPublishOptionsSection(containerEl: HTMLElement): void {
    const t = this.plugin.getStrings();
    new Setting(containerEl).setName(t.sectionPublishHeading).setHeading();

    new Setting(containerEl)
      .setName(t.preserveExtraName)
      .setDesc(t.preserveExtraDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.preserveExtraFrontmatter)
          .onChange((val) => {
            this.plugin.settings.publishOptions.preserveExtraFrontmatter = val;
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.cleanupStaleName)
      .setDesc(t.cleanupStaleDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.cleanupStaleAttachments)
          .onChange((val) => {
            this.plugin.settings.publishOptions.cleanupStaleAttachments = val;
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.slugModeName)
      .setDesc(t.slugModeDesc)
      .addDropdown((dd) => {
        for (const [val, label] of Object.entries(t.slugModeOptions)) {
          dd.addOption(val, label);
        }
        dd.setValue(this.plugin.settings.publishOptions.slugMode);
        dd.onChange((val) => {
          this.plugin.settings.publishOptions.slugMode = val as "preserve" | "pinyin";
          void this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName(t.includeHashName)
      .setDesc(t.includeHashDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.includeHashSuffix)
          .onChange((val) => {
            this.plugin.settings.publishOptions.includeHashSuffix = val;
            void this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(t.calloutModeName)
      .setDesc(t.calloutModeDesc)
      .addDropdown((dd) => {
        for (const [val, label] of Object.entries(t.calloutModeOptions)) {
          dd.addOption(val, label);
        }
        dd.setValue(this.plugin.settings.publishOptions.calloutMode);
        dd.onChange((val) => {
          this.plugin.settings.publishOptions.calloutMode = val as
            | "blockquote"
            | "gfm-alert"
            | "keep";
          void this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName(t.commitTemplateName)
      .setDesc(t.commitTemplateDesc)
      .addText((text) =>
        text
          .setValue(this.plugin.settings.publishOptions.commitMessageTemplate)
          .onChange((val) => {
            this.plugin.settings.publishOptions.commitMessageTemplate =
              val || "publish: {{collection}}/{{slug}} ({{title}})";
            void this.plugin.saveSettings();
          })
      );
  }
}
