import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { DEFAULT_AUTO_FILL_RULES } from "../settings-defaults";
import type AstroGitHubPublisherPlugin from "../main";
import type {
  AstroCollectionDef,
  AutoFillRule,
  AutoFillSourceType,
  ReasoningEffort,
} from "../types";

const SOURCE_TYPE_LABELS: Record<AutoFillSourceType, string> = {
  frontmatter: "Frontmatter 字段映射",
  noteTitle: "文章标题 (Title / H1 / 文件名)",
  fileName: "笔记文件名",
  folderName: "所在文件夹名",
  pinyinSlug: "标题转拼音 URL Slug",
  titleSlug: "标题转 URL Slug (保留原字符)",
  shortHash: "确定性短哈希 ID",
  currentDate: "当前发布日期",
  fileCreatedDate: "文件创建日期",
  fileModifiedDate: "文件修改日期",
  excerpt: "正文首段摘要",
  firstImage: "正文第一张图片",
  inlineTags: "提取正文 #标签",
  wordCount: "正文字数统计",
  readingTime: "预计阅读分钟数",
  static: "固定值",
  template: "模板表达式 ({{...}})",
};

const SOURCE_VALUE_PLACEHOLDERS: Record<AutoFillSourceType, string> = {
  frontmatter: "来源键名，逗号分隔 (如 date,created)",
  noteTitle: "无需参数",
  fileName: "无需参数",
  folderName: "根目录时的回退值 (可选)",
  pinyinSlug: "可选: hash 或最大长度如 60",
  titleSlug: "可选: hash 或最大长度如 60",
  shortHash: "可选: path (按路径) 或留空 (按标题)",
  currentDate: "日期格式 (如 YYYY-MM-DD 或 ISO)",
  fileCreatedDate: "日期格式 (如 YYYY-MM-DD)",
  fileModifiedDate: "日期格式 (如 YYYY-MM-DD)",
  excerpt: "最大字符数 (默认 160)",
  firstImage: "无需参数",
  inlineTags: "无需参数",
  wordCount: "无需参数",
  readingTime: "每分钟阅读字数 (默认 300)",
  static: "固定值 (如 false / 作者名)",
  template: "如 {{date:YYYY}}-{{pinyinSlug}}",
};

export class AstroPublisherSettingTab extends PluginSettingTab {
  private collectionDetailsEl: HTMLElement | null = null;
  private rulesListEl: HTMLElement | null = null;
  private aiModelSectionEl: HTMLElement | null = null;

  constructor(app: App, private readonly plugin: AstroGitHubPublisherPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const prevScrollTop = containerEl.scrollTop;

    containerEl.empty();
    containerEl.addClass("astro-pub-settings");

    containerEl.createEl("h2", { text: "Astro GitHub Publisher 设置" });

    this.renderGitHubSection(containerEl);
    this.renderAstroConfigSection(containerEl);
    this.renderAutoFillRulesSection(containerEl);
    this.renderAISection(containerEl);
    this.renderPublishOptionsSection(containerEl);

    if (prevScrollTop > 0) {
      requestAnimationFrame(() => {
        containerEl.scrollTop = prevScrollTop;
      });
    }
  }

  private renderGitHubSection(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "1. GitHub 仓库与凭证" });

    new Setting(containerEl)
      .setName("GitHub Personal Access Token")
      .setDesc("需要仓库读写权限 (Contents: Read and write)。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("ghp_xxxxxxxxxxxx 或 github_pat_xxxx")
          .setValue(this.plugin.settings.github.token)
          .onChange(async (value) => {
            this.plugin.settings.github.token = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("仓库所有者 (Owner)")
      .setDesc("GitHub 用户名或组织名。")
      .addText((text) =>
        text
          .setPlaceholder("octocat")
          .setValue(this.plugin.settings.github.owner)
          .onChange(async (value) => {
            this.plugin.settings.github.owner = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("仓库名称 (Repository)")
      .setDesc("Astro 博客代码仓库名。")
      .addText((text) =>
        text
          .setPlaceholder("my-astro-blog")
          .setValue(this.plugin.settings.github.repo)
          .onChange(async (value) => {
            this.plugin.settings.github.repo = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("目标分支 (Branch)")
      .setDesc("发布文章提交的目标分支（留空默认使用仓库默认分支）。")
      .addText((text) =>
        text
          .setPlaceholder("main")
          .setValue(this.plugin.settings.github.branch)
          .onChange(async (value) => {
            this.plugin.settings.github.branch = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("连接测试与仓库检测")
      .setDesc("验证 GitHub 凭证并自动识别 Astro 内容集合配置。")
      .addButton((btn) =>
        btn.setButtonText("测试连接").onClick(async () => {
          btn.setDisabled(true);
          btn.setButtonText("测试中...");
          try {
            const client = this.plugin.createGitHubClient();
            const info = await client.testConnection();
            if (!this.plugin.settings.github.branch) {
              this.plugin.settings.github.branch = info.defaultBranch;
              await this.plugin.saveSettings();
            }
            new Notice(
              `连接成功: ${info.fullName} (默认分支: ${info.defaultBranch}${
                info.canPush ? "" : "，注意：无写入权限"
              })`
            );
            this.display();
          } catch (err) {
            new Notice(`连接失败: ${(err as Error).message}`);
          } finally {
            btn.setDisabled(false);
            btn.setButtonText("测试连接");
          }
        })
      )
      .addButton((btn) =>
        btn
          .setCta()
          .setButtonText("自动识别 Astro 配置")
          .onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("识别中...");
            try {
              const config = await this.plugin.refreshAstroRepoConfig();
              new Notice(
                `识别完成: 发现 ${config.collections.length} 个文章集合 (defineCollection)`
              );
              this.display();
            } catch (err) {
              new Notice(`识别失败: ${(err as Error).message}`);
            } finally {
              btn.setDisabled(false);
              btn.setButtonText("自动识别 Astro 配置");
            }
          })
      );
  }

  private renderAstroConfigSection(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "2. Astro 集合 (define) 与 Schema 字段配置" });

    const repoConfig = this.plugin.settings.repoConfig;
    if (!repoConfig) {
      const emptyBox = containerEl.createDiv({ cls: "astro-pub-info-box" });
      emptyBox.setText(
        "尚未识别仓库配置。请先填写上方 GitHub 凭证并点击「自动识别 Astro 配置」。"
      );
      return;
    }

    const statusBox = containerEl.createDiv({ cls: "astro-pub-info-box" });
    statusBox.createEl("div", {
      text: `Astro 仓库: ${repoConfig.isAstroRepo ? "已确认" : "未检测到 astro.config"} | 配置文件: ${
        repoConfig.contentConfigPath ?? "未找到"
      }`,
    });
    if (repoConfig.warnings.length > 0) {
      const warnEl = statusBox.createEl("div", { cls: "astro-pub-warn-text" });
      warnEl.setText(`提示: ${repoConfig.warnings.join("；")}`);
    }

    if (repoConfig.collections.length === 0) {
      return;
    }

    const selectedName =
      this.plugin.settings.selectedCollection &&
      repoConfig.collections.some((c) => c.name === this.plugin.settings.selectedCollection)
        ? this.plugin.settings.selectedCollection
        : repoConfig.collections[0].name;

    if (selectedName !== this.plugin.settings.selectedCollection) {
      this.plugin.settings.selectedCollection = selectedName;
      void this.plugin.saveSettings();
    }

    new Setting(containerEl)
      .setName("默认文章集合 (define)")
      .setDesc("选择仓库中 defineCollection 定义的目标文章集合。")
      .addDropdown((dropdown) => {
        for (const col of repoConfig.collections) {
          dropdown.addOption(col.name, `${col.name} (${col.directory})`);
        }
        dropdown.setValue(selectedName);
        dropdown.onChange(async (value) => {
          this.plugin.settings.selectedCollection = value;
          await this.plugin.saveSettings();
          this.refreshCollectionDetails();
        });
      });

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
    const override = this.plugin.settings.directoryOverrides[col.name] ?? "";
    new Setting(containerEl)
      .setName("识别目录 (可覆盖)")
      .setDesc(`自动识别目录: ${col.directory} (${col.loaderType})`)
      .addText((text) =>
        text
          .setPlaceholder(col.directory)
          .setValue(override)
          .onChange(async (value) => {
            const clean = value.trim().replace(/^\/+|\/+$/g, "");
            if (clean) {
              this.plugin.settings.directoryOverrides[col.name] = clean;
            } else {
              delete this.plugin.settings.directoryOverrides[col.name];
            }
            await this.plugin.saveSettings();
          })
      );

    const schemaWrapper = containerEl.createDiv({ cls: "astro-pub-schema-table-wrap" });
    schemaWrapper.createEl("div", {
      cls: "astro-pub-subheading",
      text: `识别到的 Frontmatter 字段 (${col.fields.length} 个) —— 可自定义字段描述以指导 AI 生成`,
    });

    if (col.fields.length === 0) {
      schemaWrapper.createEl("p", {
        cls: "setting-item-description",
        text: "该集合未解析到 Zod schema 字段，发布时可手动填写或自动保留现有 frontmatter。",
      });
      return;
    }

    const table = schemaWrapper.createEl("table", { cls: "astro-pub-schema-table" });
    const thead = table.createEl("thead");
    const headRow = thead.createEl("tr");
    for (const h of ["字段名", "类型", "必填", "默认值", "字段描述 (供 AI 参考)", "操作"]) {
      headRow.createEl("th", { text: h });
    }

    const tbody = table.createEl("tbody");
    for (const field of col.fields) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: field.name });
      tr.createEl("td", {
        text: field.enumValues
          ? `enum(${field.enumValues.join("|")})`
          : field.itemType
            ? `array<${field.itemType}>`
            : field.type,
      });
      tr.createEl("td", { text: field.required ? "是" : "否" });
      tr.createEl("td", {
        text:
          field.defaultValue !== undefined ? JSON.stringify(field.defaultValue) : "-",
      });

      // Editable field description input for AI guidance
      const descTd = tr.createEl("td");
      const currentDesc =
        this.plugin.settings.fieldDescriptions[col.name]?.[field.name] ??
        field.description ??
        "";
      const descInput = descTd.createEl("input", {
        type: "text",
        cls: "astro-pub-desc-input",
        placeholder: field.description
          ? `Schema: ${field.description}`
          : "输入字段说明 (如: 2-5个中文技术标签)",
        value: currentDesc,
      });
      descInput.addEventListener("change", async () => {
        const val = descInput.value.trim();
        if (!this.plugin.settings.fieldDescriptions[col.name]) {
          this.plugin.settings.fieldDescriptions[col.name] = {};
        }
        if (val) {
          this.plugin.settings.fieldDescriptions[col.name][field.name] = val;
        } else {
          delete this.plugin.settings.fieldDescriptions[col.name][field.name];
        }
        await this.plugin.saveSettings();
      });

      const actionTd = tr.createEl("td");
      const addRuleBtn = actionTd.createEl("button", { text: "+ 自动规则" });
      addRuleBtn.addEventListener("click", async () => {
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
        await this.plugin.saveSettings();
        this.refreshRulesList();
        new Notice(`已为字段 "${field.name}" 添加自动规则`);
      });
    }
  }

  private renderAutoFillRulesSection(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "3. Frontmatter 自动填充规则" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "当笔记原有 frontmatter 与目标字段不完全一致时，插件会先进行智能别名匹配，再按以下规则自动填充。支持为 id/slug 等字段配置拼音 URL Slug、字数/阅读时间、模板表达式等。",
    });

    this.rulesListEl = containerEl.createDiv({ cls: "astro-pub-rules-list" });
    this.refreshRulesList();

    new Setting(containerEl)
      .addButton((btn) =>
        btn
          .setCta()
          .setButtonText("+ 新增规则")
          .onClick(async () => {
            this.plugin.settings.autoFillRules.push({
              id: `rule-${Date.now()}`,
              collectionName: "*",
              targetField: "",
              sourceType: "frontmatter",
              sourceValue: "",
              overwriteExisting: false,
              enabled: true,
            });
            await this.plugin.saveSettings();
            this.refreshRulesList();
          })
      )
      .addButton((btn) =>
        btn.setButtonText("恢复默认规则").onClick(async () => {
          this.plugin.settings.autoFillRules = DEFAULT_AUTO_FILL_RULES.map((r) => ({
            ...r,
          }));
          await this.plugin.saveSettings();
          this.refreshRulesList();
        })
      );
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
    const row = parent.createDiv({ cls: "astro-pub-rule-row" });

    // Scope dropdown
    const scopeSelect = row.createEl("select", { title: "适用集合" });
    scopeSelect.createEl("option", { value: "*", text: "全部集合 (*)" });
    for (const c of collections) {
      scopeSelect.createEl("option", { value: c.name, text: c.name });
    }
    scopeSelect.value = rule.collectionName;
    scopeSelect.addEventListener("change", async () => {
      rule.collectionName = scopeSelect.value;
      await this.plugin.saveSettings();
    });

    // Target field input
    const targetInput = row.createEl("input", {
      type: "text",
      placeholder: "目标字段 (如 id / pubDate)",
      value: rule.targetField,
    });
    targetInput.addEventListener("change", async () => {
      rule.targetField = targetInput.value.trim();
      await this.plugin.saveSettings();
    });

    // Source type dropdown
    const sourceSelect = row.createEl("select", { title: "填充来源" });
    for (const [k, label] of Object.entries(SOURCE_TYPE_LABELS)) {
      sourceSelect.createEl("option", { value: k, text: label });
    }
    sourceSelect.value = rule.sourceType;

    // Source value input
    const valInput = row.createEl("input", {
      type: "text",
      placeholder: SOURCE_VALUE_PLACEHOLDERS[rule.sourceType] ?? "参数 / 格式",
      value: rule.sourceValue,
    });

    sourceSelect.addEventListener("change", async () => {
      rule.sourceType = sourceSelect.value as AutoFillSourceType;
      valInput.placeholder = SOURCE_VALUE_PLACEHOLDERS[rule.sourceType] ?? "参数 / 格式";
      await this.plugin.saveSettings();
    });

    valInput.addEventListener("change", async () => {
      rule.sourceValue = valInput.value;
      await this.plugin.saveSettings();
    });

    // Overwrite checkbox
    const overwriteLabel = row.createEl("label", {
      cls: "astro-pub-inline-check",
      title: "强制覆盖笔记已有 frontmatter 值",
    });
    const overwriteCb = overwriteLabel.createEl("input", { type: "checkbox" });
    overwriteCb.checked = rule.overwriteExisting;
    overwriteLabel.createSpan({ text: "覆盖" });
    overwriteCb.addEventListener("change", async () => {
      rule.overwriteExisting = overwriteCb.checked;
      await this.plugin.saveSettings();
    });

    // Enabled checkbox
    const enabledLabel = row.createEl("label", { cls: "astro-pub-inline-check" });
    const enabledCb = enabledLabel.createEl("input", { type: "checkbox" });
    enabledCb.checked = rule.enabled;
    enabledLabel.createSpan({ text: "启用" });
    enabledCb.addEventListener("change", async () => {
      rule.enabled = enabledCb.checked;
      await this.plugin.saveSettings();
    });

    // Delete button (re-renders only rulesListEl so page scroll position stays intact)
    const delBtn = row.createEl("button", { text: "删除", cls: "mod-warning" });
    delBtn.addEventListener("click", async () => {
      this.plugin.settings.autoFillRules.splice(index, 1);
      await this.plugin.saveSettings();
      this.refreshRulesList();
    });
  }

  private renderAISection(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "4. AI 自动生成 Frontmatter (OpenAI 兼容)" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "配置兼容 OpenAI 接口的 URL 与 API Key 后，可在发布弹窗中手动触发 AI 根据文章内容和字段描述生成 Frontmatter。",
    });

    new Setting(containerEl)
      .setName("API Base URL")
      .setDesc("OpenAI 兼容接口地址，例如 https://api.openai.com/v1 或第三方兼容端点。")
      .addText((text) =>
        text
          .setPlaceholder("https://api.openai.com/v1")
          .setValue(this.plugin.settings.ai.baseUrl)
          .onChange(async (val) => {
            this.plugin.settings.ai.baseUrl = val.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("API Key")
      .setDesc("用于鉴权的 Bearer Key（本地无鉴权模型如 Ollama 可留空）。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("sk-xxxxxxxxxxxx")
          .setValue(this.plugin.settings.ai.apiKey)
          .onChange(async (val) => {
            this.plugin.settings.ai.apiKey = val.trim();
            await this.plugin.saveSettings();
          });
      });

    this.aiModelSectionEl = containerEl.createDiv();
    this.refreshAIModelControls();

    new Setting(containerEl)
      .setName("思考深度 (Reasoning Effort)")
      .setDesc("适用于支持 reasoning_effort 参数的推理模型；选择「不启用」则不发送该参数。")
      .addDropdown((dd) =>
        dd
          .addOption("none", "不启用 (默认)")
          .addOption("low", "低 (low)")
          .addOption("medium", "中 (medium)")
          .addOption("high", "高 (high)")
          .setValue(this.plugin.settings.ai.reasoningEffort)
          .onChange(async (val) => {
            this.plugin.settings.ai.reasoningEffort = val as ReasoningEffort;
            await this.plugin.saveSettings();
          })
      );
  }

  private refreshAIModelControls(): void {
    if (!this.aiModelSectionEl) return;
    this.aiModelSectionEl.empty();

    const availableModels = this.plugin.settings.ai.availableModels;
    const currentModel = this.plugin.settings.ai.model;

    const modelSetting = new Setting(this.aiModelSectionEl)
      .setName("模型名称 (Model)")
      .setDesc("点击「获取模型列表」自动拉取可用模型，也可直接在右侧手动输入模型 ID。");

    if (availableModels.length > 0) {
      modelSetting.addDropdown((dd) => {
        dd.addOption("", "-- 从已获取列表选择 --");
        for (const m of availableModels) {
          dd.addOption(m, m);
        }
        dd.setValue(availableModels.includes(currentModel) ? currentModel : "");
        dd.onChange(async (val) => {
          if (val) {
            this.plugin.settings.ai.model = val;
            await this.plugin.saveSettings();
            this.refreshAIModelControls();
          }
        });
      });
    }

    modelSetting.addText((text) =>
      text
        .setPlaceholder("如 gpt-4o-mini / deepseek-chat")
        .setValue(currentModel)
        .onChange(async (val) => {
          this.plugin.settings.ai.model = val.trim();
          await this.plugin.saveSettings();
        })
    );

    modelSetting.addButton((btn) =>
      btn.setButtonText("获取模型列表").onClick(async () => {
        btn.setDisabled(true);
        btn.setButtonText("获取中...");
        try {
          const client = this.plugin.createAIClient();
          const models = await client.fetchModels();
          this.plugin.settings.ai.availableModels = models;
          if (!this.plugin.settings.ai.model && models.length > 0) {
            this.plugin.settings.ai.model = models[0];
          }
          await this.plugin.saveSettings();
          this.refreshAIModelControls();
          new Notice(`已获取 ${models.length} 个模型`);
        } catch (err) {
          new Notice((err as Error).message);
        } finally {
          btn.setDisabled(false);
          btn.setButtonText("获取模型列表");
        }
      })
    );
  }

  private renderPublishOptionsSection(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "5. Markdown 转换与目录规则" });

    new Setting(containerEl)
      .setName("保留未在 Schema 中声明的 Frontmatter 字段")
      .setDesc("关闭时仅输出目标 Astro schema 识别的字段，避免校验报错。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.preserveExtraFrontmatter)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.preserveExtraFrontmatter = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("覆盖更新时清理旧附件")
      .setDesc("重复发布覆盖文章目录时，自动移除该目录下不再引用的旧附件。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.cleanupStaleAttachments)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.cleanupStaleAttachments = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("目录与附件命名规则")
      .setDesc("默认保留原标题中的文字（如中文、英文、数字），仅将空格和特殊字符转义为连字符 (-)。")
      .addDropdown((dd) =>
        dd
          .addOption("preserve", "保留原标题字符，仅转义特殊字符与空格 (默认)")
          .addOption("pinyin", "中文转拼音 (纯 ASCII)")
          .setValue(this.plugin.settings.publishOptions.slugMode)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.slugMode = val as "preserve" | "pinyin";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("目录名固定附加短哈希")
      .setDesc(
        "默认仅在出现同目录名冲突或纯非字母标题时附加哈希；开启后所有文章目录都会附加确定性短哈希（同标题仍保持一致并覆盖更新）。"
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.publishOptions.includeHashSuffix)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.includeHashSuffix = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Obsidian Callout 转换方式")
      .setDesc("将 `> [!note]` 转换为 Astro 原生支持的 Markdown 格式。")
      .addDropdown((dd) =>
        dd
          .addOption("blockquote", "标准引用块 (> **Note: 标题**)")
          .addOption("gfm-alert", "GFM Alert (> [!NOTE])")
          .addOption("keep", "保持原样")
          .setValue(this.plugin.settings.publishOptions.calloutMode)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.calloutMode = val as
              | "blockquote"
              | "gfm-alert"
              | "keep";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Commit 提交信息模板")
      .setDesc("支持变量: {{collection}}, {{slug}}, {{title}}")
      .addText((text) =>
        text
          .setValue(this.plugin.settings.publishOptions.commitMessageTemplate)
          .onChange(async (val) => {
            this.plugin.settings.publishOptions.commitMessageTemplate =
              val || "publish: {{collection}}/{{slug}} ({{title}})";
            await this.plugin.saveSettings();
          })
      );
  }
}
