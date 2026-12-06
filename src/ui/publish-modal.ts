import { App, Modal, Notice, Setting, TFile } from "obsidian";
import {
  applyCustomFieldDescriptions,
  coerceFieldValue,
  extractNoteTitle,
  resolveFrontmatterFields,
  validateFieldValue,
} from "../frontmatter/smart-mapper";
import {
  convertNoteToAstroMarkdown,
  type AttachmentResolver,
} from "../markdown/astro-converter";
import {
  generateArticleSlug,
  isValidCleanSlug,
  resolveUniqueArticleSlug,
} from "../utils/slug";
import type AstroGitHubPublisherPlugin from "../main";
import type {
  AstroCollectionDef,
  FieldFillSource,
  NoteContext,
  ResolvedFieldValue,
} from "../types";

const SOURCE_BADGE_LABELS: Record<FieldFillSource, string> = {
  rule: "自动规则",
  "frontmatter-exact": "原字段匹配",
  "frontmatter-alias": "智能别名匹配",
  "smart-inference": "智能推断",
  "schema-default": "Schema 默认",
  ai: "AI 生成",
  manual: "手动填写",
  missing: "待填写",
};

export class AstroPublishModal extends Modal {
  private selectedCollectionName = "";
  private resolvedFields: ResolvedFieldValue[] = [];
  private manualValues: Record<string, unknown> = {};
  private customFields: Record<string, string> = {};
  private slug = "";
  private slugManuallyEdited = false;
  private isOverwrite = false;
  private repoCheckStatus: "idle" | "checking" | "ready" | "error" = "idle";
  private repoCheckNote = "";
  private existingFolderMap: Map<string, string | null> | null = null;
  private isPublishing = false;
  private isGeneratingAI = false;

  private formContainerEl!: HTMLElement;
  private slugStatusEl!: HTMLElement;
  private slugInputEl!: HTMLInputElement;
  private previewContainerEl!: HTMLElement;
  private publishBtnEl!: HTMLButtonElement;

  constructor(
    app: App,
    private readonly plugin: AstroGitHubPublisherPlugin,
    private readonly file: TFile,
    private readonly noteContext: NoteContext,
    private readonly resolver: AttachmentResolver
  ) {
    super(app);
  }

  onOpen(): void {
    void this.initializeModal();
  }

  private async initializeModal(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("astro-pub-modal");

    contentEl.createEl("h2", { text: `发布到 Astro GitHub: ${this.file.basename}` });

    // If repoConfig is missing, try to auto-detect first
    if (!this.plugin.settings.repoConfig || this.plugin.settings.repoConfig.collections.length === 0) {
      const loadingEl = contentEl.createDiv({ cls: "astro-pub-info-box" });
      loadingEl.setText("正在连接 GitHub 并自动识别 Astro 配置文件...");
      try {
        await this.plugin.refreshAstroRepoConfig();
      } catch (err) {
        loadingEl.setText(
          `未能自动识别 Astro 配置: ${(err as Error).message}。请先在插件设置中配置 GitHub 凭证。`
        );
        return;
      }
      contentEl.empty();
      contentEl.createEl("h2", { text: `发布到 Astro GitHub: ${this.file.basename}` });
    }

    const collections = this.plugin.settings.repoConfig?.collections ?? [];
    if (collections.length === 0) {
      contentEl.createDiv({
        cls: "astro-pub-warn-text",
        text: "未在仓库中找到任何 Astro defineCollection 配置，请检查仓库或设置。",
      });
      return;
    }

    this.selectedCollectionName =
      collections.find((c) => c.name === this.plugin.settings.selectedCollection)?.name ??
      collections[0].name;

    this.renderCollectionSelector(contentEl, collections);
    this.renderSlugSection(contentEl);

    this.formContainerEl = contentEl.createDiv({ cls: "astro-pub-form-section" });
    this.previewContainerEl = contentEl.createDiv({ cls: "astro-pub-preview-section" });

    const footerEl = contentEl.createDiv({ cls: "astro-pub-modal-footer" });
    const cancelBtn = footerEl.createEl("button", { text: "取消" });
    cancelBtn.addEventListener("click", () => this.close());

    this.publishBtnEl = footerEl.createEl("button", {
      text: "发布到 GitHub",
      cls: "mod-cta",
    });
    this.publishBtnEl.addEventListener("click", () => void this.handlePublish());

    this.recomputeForCollection();
    await this.refreshRepoFolderState();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private getActiveCollection(): AstroCollectionDef {
    const collections = this.plugin.settings.repoConfig?.collections ?? [];
    return (
      collections.find((c) => c.name === this.selectedCollectionName) ?? collections[0]
    );
  }

  private getTargetDirectory(): string {
    const col = this.getActiveCollection();
    return this.plugin.settings.directoryOverrides[col.name] || col.directory;
  }

  private getArticleTitle(): string {
    const titleFieldVal = this.manualValues.title;
    if (typeof titleFieldVal === "string" && titleFieldVal.trim()) {
      return titleFieldVal.trim();
    }
    return extractNoteTitle(this.noteContext);
  }

  private renderCollectionSelector(
    parent: HTMLElement,
    collections: AstroCollectionDef[]
  ): void {
    new Setting(parent)
      .setName("目标文章集合 (define)")
      .setDesc(`配置文件: ${this.plugin.settings.repoConfig?.contentConfigPath ?? "未知"}`)
      .addDropdown((dd) => {
        for (const c of collections) {
          const dir = this.plugin.settings.directoryOverrides[c.name] || c.directory;
          dd.addOption(c.name, `${c.name} → ${dir}`);
        }
        dd.setValue(this.selectedCollectionName);
        dd.onChange((val) => {
          void (async () => {
            this.selectedCollectionName = val;
            this.plugin.settings.selectedCollection = val;
            await this.plugin.saveSettings();
            this.slugManuallyEdited = false;
            this.existingFolderMap = null;
            this.recomputeForCollection();
            await this.refreshRepoFolderState();
          })();
        });
      });
  }

  private renderSlugSection(parent: HTMLElement): void {
    const slugSetting = new Setting(parent)
      .setName("文章唯一目录名 (Slug)")
      .setDesc("默认保留原标题文字并转义空格与特殊字符为连字符 (-)，不含空格和特殊字符；同标题文章再次发布将覆盖更新。");

    slugSetting.addText((text) => {
      this.slugInputEl = text.inputEl;
      text.setPlaceholder("my-article-slug").onChange((val) => {
        this.slug = val.trim().toLowerCase();
        this.slugManuallyEdited = true;
        this.updateSlugStatusUI();
      });
    });

    slugSetting.addButton((btn) =>
      btn.setButtonText("按标题重新生成").onClick(() => {
        this.slugManuallyEdited = false;
        this.recomputeSlugFromTitle();
        this.updateSlugStatusUI();
      })
    );

    this.slugStatusEl = parent.createDiv({ cls: "astro-pub-slug-status" });
  }

  private recomputeForCollection(): void {
    const col = this.getActiveCollection();
    const fieldsWithDescriptions = applyCustomFieldDescriptions(
      col.fields,
      col.name,
      this.plugin.settings.fieldDescriptions
    );
    this.resolvedFields = resolveFrontmatterFields(
      fieldsWithDescriptions,
      col.name,
      this.noteContext,
      this.plugin.settings.autoFillRules
    );

    this.manualValues = {};
    for (const item of this.resolvedFields) {
      this.manualValues[item.field.name] = item.value;
    }

    // Preserve any existing custom frontmatter if option enabled
    this.customFields = {};
    if (this.plugin.settings.publishOptions.preserveExtraFrontmatter) {
      const schemaNames = new Set(col.fields.map((f) => f.name));
      for (const [k, v] of Object.entries(this.noteContext.frontmatter)) {
        if (!schemaNames.has(k) && v !== undefined && v !== null) {
          this.customFields[k] = Array.isArray(v) ? v.join(", ") : String(v);
        }
      }
    }

    this.recomputeSlugFromTitle();
    this.renderFrontmatterForm();
    this.updateSlugStatusUI();
    void this.refreshAttachmentPreview();
  }

  private recomputeSlugFromTitle(): void {
    const title = this.getArticleTitle();
    const historyKey = `${this.selectedCollectionName}::${this.file.path}`;
    const prevRecord = this.plugin.settings.publishedHistory[historyKey];

    if (this.existingFolderMap) {
      const resolved = resolveUniqueArticleSlug(title, this.existingFolderMap, {
        includeHashSuffix: this.plugin.settings.publishOptions.includeHashSuffix,
        slugMode: this.plugin.settings.publishOptions.slugMode,
        previousSlugForNote: prevRecord?.slug,
      });
      this.slug = resolved.slug;
      this.isOverwrite = resolved.isOverwrite;
    } else {
      this.slug = generateArticleSlug(title, {
        includeHashSuffix: this.plugin.settings.publishOptions.includeHashSuffix,
        slugMode: this.plugin.settings.publishOptions.slugMode,
      });
      this.isOverwrite = false;
    }

    if (this.slugInputEl) {
      this.slugInputEl.value = this.slug;
    }
  }

  private async refreshRepoFolderState(): Promise<void> {
    this.repoCheckStatus = "checking";
    this.repoCheckNote = "正在检查仓库中是否已存在同标题文章...";
    this.updateSlugStatusUI();

    try {
      const client = this.plugin.createGitHubClient();
      const title = this.getArticleTitle();
      const baseSlug = generateArticleSlug(title, {
        includeHashSuffix: this.plugin.settings.publishOptions.includeHashSuffix,
        slugMode: this.plugin.settings.publishOptions.slugMode,
      });
      const historyKey = `${this.selectedCollectionName}::${this.file.path}`;
      const prevSlug = this.plugin.settings.publishedHistory[historyKey]?.slug ?? "";

      this.existingFolderMap = await client.inspectExistingArticleFolders(
        this.getTargetDirectory(),
        [baseSlug, prevSlug, this.slug].filter(Boolean)
      );

      this.repoCheckStatus = "ready";
      if (!this.slugManuallyEdited) {
        this.recomputeSlugFromTitle();
      } else {
        const existingTitle = this.existingFolderMap.get(this.slug);
        this.isOverwrite =
          existingTitle !== undefined && existingTitle?.trim() === title.trim();
      }
      this.updateSlugStatusUI();
    } catch (err) {
      this.repoCheckStatus = "error";
      this.repoCheckNote = `仓库状态检查失败: ${(err as Error).message}`;
      this.updateSlugStatusUI();
    }
  }

  private updateSlugStatusUI(): void {
    if (!this.slugStatusEl) return;
    this.slugStatusEl.empty();

    const targetDir = this.getTargetDirectory();
    const fullPath = `${targetDir}/${this.slug || "<invalid>"}/index.md`;
    this.slugStatusEl.createDiv({
      cls: "astro-pub-target-path",
      text: `目标路径: ${fullPath}`,
    });

    if (!isValidCleanSlug(this.slug)) {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-error-text",
        text: "目录名格式无效：不能包含空格或特殊字符，仅允许字母/文字、数字与连字符 (-)。",
      });
      return;
    }

    if (this.repoCheckStatus === "checking") {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-muted-text",
        text: this.repoCheckNote,
      });
    } else if (this.repoCheckStatus === "error") {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-warn-text",
        text: this.repoCheckNote,
      });
    } else if (this.isOverwrite) {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-badge-overwrite",
        text: "覆盖更新: 检测到同标题文章目录已存在，本次发布将覆盖更新。",
      });
    } else if (this.existingFolderMap?.has(this.slug)) {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-warn-text",
        text: "注意: 仓库中已存在同名目录且标题不同，建议点击「按标题重新生成」自动去重。",
      });
    } else {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-badge-new",
        text: "新建发布: 将创建新的唯一文章目录。",
      });
    }
  }

  private renderFrontmatterForm(): void {
    this.formContainerEl.empty();

    const headerBar = this.formContainerEl.createDiv({ cls: "astro-pub-form-header" });
    headerBar.createEl("h3", { text: "Frontmatter 字段" });

    if (this.resolvedFields.length > 0) {
      const aiActions = headerBar.createDiv({ cls: "astro-pub-ai-actions" });
      const fillMissingBtn = aiActions.createEl("button", {
        text: "✨ AI 补全空字段",
        title: "仅对当前缺失或为空的字段使用 AI 生成",
      });
      fillMissingBtn.disabled = this.isGeneratingAI;
      fillMissingBtn.addEventListener("click", () => {
        void this.handleAIGenerate(true, fillMissingBtn);
      });

      const fillAllBtn = aiActions.createEl("button", {
        text: "✨ AI 生成全部",
        title: "根据文章内容和字段描述重新生成全部可写字段",
      });
      fillAllBtn.disabled = this.isGeneratingAI;
      fillAllBtn.addEventListener("click", () => {
        void this.handleAIGenerate(false, fillAllBtn);
      });
    }

    if (this.resolvedFields.length === 0) {
      this.formContainerEl.createEl("p", {
        cls: "setting-item-description",
        text: "目标集合未定义 Schema 字段，您可以直接发布或添加自定义字段。",
      });
    }

    for (const item of this.resolvedFields) {
      const { field } = item;
      const row = this.formContainerEl.createDiv({ cls: "astro-pub-field-row" });

      const header = row.createDiv({ cls: "astro-pub-field-header" });
      const labelEl = header.createSpan({ cls: "astro-pub-field-name" });
      labelEl.setText(`${field.name}${field.required ? " *" : ""}`);
      header.createSpan({
        cls: "astro-pub-field-type",
        text: field.enumValues
          ? `enum(${field.enumValues.join("|")})`
          : field.itemType
            ? `array<${field.itemType}>`
            : field.type,
      });

      const badge = header.createSpan({
        cls: `astro-pub-source-badge source-${item.source}`,
        text: SOURCE_BADGE_LABELS[item.source],
      });
      if (item.sourceDetail) {
        badge.setAttr("title", item.sourceDetail);
      }

      const validationEl = row.createDiv({ cls: "astro-pub-field-error" });
      const updateValidation = (val: unknown) => {
        const coerced = coerceFieldValue(val, field);
        this.manualValues[field.name] = coerced;
        const check = validateFieldValue(coerced, field);
        validationEl.setText(check.valid ? "" : check.error ?? "Invalid value");
        if (field.name === "title" && !this.slugManuallyEdited) {
          this.recomputeSlugFromTitle();
          this.updateSlugStatusUI();
        }
      };

      const currentVal = this.manualValues[field.name];

      if (field.type === "boolean") {
        const toggleWrap = row.createDiv({ cls: "astro-pub-checkbox-wrap" });
        const cb = toggleWrap.createEl("input", { type: "checkbox" });
        cb.checked = Boolean(currentVal);
        toggleWrap.createSpan({ text: cb.checked ? "true" : "false" });
        cb.addEventListener("change", () => {
          item.source = "manual";
          badge.setText(SOURCE_BADGE_LABELS.manual);
          toggleWrap.querySelector("span")!.setText(cb.checked ? "true" : "false");
          updateValidation(cb.checked);
        });
      } else if (field.type === "enum" && field.enumValues?.length) {
        const select = row.createEl("select", { cls: "astro-pub-input" });
        if (!field.required) {
          select.createEl("option", { value: "", text: "-- 未选择 --" });
        }
        for (const opt of field.enumValues) {
          select.createEl("option", { value: opt, text: opt });
        }
        select.value = currentVal !== undefined ? String(currentVal) : "";
        select.addEventListener("change", () => {
          item.source = "manual";
          badge.setText(SOURCE_BADGE_LABELS.manual);
          updateValidation(select.value || undefined);
        });
      } else if (field.name === "description" || field.name === "summary") {
        const textarea = row.createEl("textarea", {
          cls: "astro-pub-input astro-pub-textarea",
        });
        textarea.rows = 2;
        textarea.value = currentVal !== undefined ? String(currentVal) : "";
        textarea.addEventListener("input", () => {
          item.source = "manual";
          badge.setText(SOURCE_BADGE_LABELS.manual);
          updateValidation(textarea.value);
        });
      } else {
        const input = row.createEl("input", {
          type: field.type === "number" ? "number" : "text",
          cls: "astro-pub-input",
        });
        if (field.type === "array") {
          input.placeholder = "逗号分隔，如: astro, obsidian";
          input.value = Array.isArray(currentVal)
            ? currentVal.join(", ")
            : currentVal !== undefined
              ? String(currentVal)
              : "";
        } else {
          input.placeholder =
            field.type === "date"
              ? "YYYY-MM-DD"
              : field.description ?? `输入 ${field.name}`;
          input.value = currentVal !== undefined ? String(currentVal) : "";
        }
        input.addEventListener("input", () => {
          item.source = "manual";
          badge.setText(SOURCE_BADGE_LABELS.manual);
          updateValidation(input.value);
        });
      }

      if (field.description) {
        row.createDiv({ cls: "setting-item-description", text: field.description });
      }
      if (!item.valid && item.validationError) {
        validationEl.setText(item.validationError);
      }
    }
  }

  private buildFinalFrontmatterObject(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    const col = this.getActiveCollection();

    for (const field of col.fields) {
      const val = coerceFieldValue(this.manualValues[field.name], field);
      if (val !== undefined) {
        out[field.name] = val;
      }
    }

    for (const [k, v] of Object.entries(this.customFields)) {
      if (out[k] === undefined && v.trim()) {
        out[k] = v.trim();
      }
    }

    return out;
  }

  private async refreshAttachmentPreview(): Promise<void> {
    if (!this.previewContainerEl) return;
    this.previewContainerEl.empty();

    const col = this.getActiveCollection();
    const preview = await convertNoteToAstroMarkdown({
      body: this.noteContext.body,
      sourceFilePath: this.file.path,
      frontmatter: this.buildFinalFrontmatterObject(),
      schemaFields: col.fields,
      options: this.plugin.settings.publishOptions,
      resolver: this.resolver,
    });

    this.previewContainerEl.createEl("h3", {
      text: `本地附件与内容检查 (${preview.attachments.length} 个附件)`,
    });

    if (preview.attachments.length > 0) {
      const list = this.previewContainerEl.createEl("ul", {
        cls: "astro-pub-attachment-list",
      });
      for (const att of preview.attachments) {
        list.createEl("li", {
          text: `${att.vaultPath} → ./${att.sanitizedFileName} (${Math.max(
            1,
            Math.round(att.data.byteLength / 1024)
          )} KB)`,
        });
      }
    } else {
      this.previewContainerEl.createEl("p", {
        cls: "setting-item-description",
        text: "未检测到需要打包上传的本地附件。",
      });
    }

    if (preview.warnings.length > 0) {
      const warnBox = this.previewContainerEl.createDiv({ cls: "astro-pub-warn-text" });
      warnBox.setText(`转换提示: ${preview.warnings.join("；")}`);
    }
  }

  private async handlePublish(): Promise<void> {
    if (this.isPublishing) return;

    if (!isValidCleanSlug(this.slug)) {
      new Notice("文章目录名无效：不能包含空格或特殊字符，仅允许字母/文字、数字和连字符 (-)。");
      return;
    }

    const col = this.getActiveCollection();
    const finalFrontmatter = this.buildFinalFrontmatterObject();

    // Validate all schema fields
    for (const field of col.fields) {
      const check = validateFieldValue(finalFrontmatter[field.name], field);
      if (!check.valid) {
        new Notice(check.error ?? `字段 ${field.name} 校验失败`);
        return;
      }
    }

    this.isPublishing = true;
    this.publishBtnEl.disabled = true;
    this.publishBtnEl.setText("正在发布...");

    try {
      const converted = await convertNoteToAstroMarkdown({
        body: this.noteContext.body,
        sourceFilePath: this.file.path,
        frontmatter: finalFrontmatter,
        schemaFields: col.fields,
        options: this.plugin.settings.publishOptions,
        resolver: this.resolver,
      });

      const title = this.getArticleTitle();
      const targetDir = this.getTargetDirectory();
      const commitMessage = this.plugin.settings.publishOptions.commitMessageTemplate
        .replace(/\{\{collection\}\}/g, col.name)
        .replace(/\{\{slug\}\}/g, this.slug)
        .replace(/\{\{title\}\}/g, title);

      const client = this.plugin.createGitHubClient();
      const result = await client.publishArticleAtomic({
        collectionDir: targetDir,
        slug: this.slug,
        markdownContent: converted.markdown,
        attachments: converted.attachments,
        commitMessage,
        cleanupStaleAttachments:
          this.plugin.settings.publishOptions.cleanupStaleAttachments,
      });

      const historyKey = `${col.name}::${this.file.path}`;
      this.plugin.settings.publishedHistory[historyKey] = {
        notePath: this.file.path,
        collectionName: col.name,
        targetDir,
        slug: this.slug,
        title,
        lastPublishedAt: Date.now(),
        commitSha: result.commitSha,
      };
      await this.plugin.saveSettings();

      new Notice(
        `${this.isOverwrite ? "覆盖更新" : "发布"}成功: ${result.articleFolderPath}/index.md (附件 ${
          converted.attachments.length
        } 个)`
      );
      this.close();
    } catch (err) {
      new Notice(`发布失败: ${(err as Error).message}`);
    } finally {
      this.isPublishing = false;
      if (this.publishBtnEl) {
        this.publishBtnEl.disabled = false;
        this.publishBtnEl.setText("发布到 GitHub");
      }
    }
  }

  private async handleAIGenerate(
    onlyMissing: boolean,
    triggerBtn: HTMLButtonElement
  ): Promise<void> {
    if (this.isGeneratingAI) return;

    const col = this.getActiveCollection();
    const fieldsWithDescriptions = applyCustomFieldDescriptions(
      col.fields,
      col.name,
      this.plugin.settings.fieldDescriptions
    );

    const isFieldEmpty = (val: unknown) =>
      val === undefined ||
      val === null ||
      val === "" ||
      (Array.isArray(val) && val.length === 0);

    const targetFieldNames = onlyMissing
      ? fieldsWithDescriptions
          .filter((f) => f.type !== "image" && isFieldEmpty(this.manualValues[f.name]))
          .map((f) => f.name)
      : fieldsWithDescriptions
          .filter((f) => f.type !== "image")
          .map((f) => f.name);

    if (targetFieldNames.length === 0) {
      new Notice("当前没有需要 AI 补全的空字段。");
      return;
    }

    const originalLabel = triggerBtn.textContent ?? "AI 生成";
    this.isGeneratingAI = true;
    this.renderFrontmatterForm();

    try {
      const aiClient = this.plugin.createAIClient();
      const generated = await aiClient.generateFrontmatter({
        collectionName: col.name,
        fields: fieldsWithDescriptions,
        note: this.noteContext,
        currentValues: this.manualValues,
        targetFieldNames,
      });

      let updatedCount = 0;
      for (const item of this.resolvedFields) {
        if (!Object.prototype.hasOwnProperty.call(generated, item.field.name)) {
          continue;
        }
        const val = generated[item.field.name];
        if (val === undefined) continue;
        if (onlyMissing && !isFieldEmpty(this.manualValues[item.field.name])) {
          continue;
        }

        const coerced = coerceFieldValue(val, item.field);
        const check = validateFieldValue(coerced, item.field);
        this.manualValues[item.field.name] = coerced;
        item.value = coerced;
        item.source = "ai";
        item.sourceDetail = `AI 生成 (${this.plugin.settings.ai.model})`;
        item.valid = check.valid;
        item.validationError = check.error;
        updatedCount++;
      }

      if (!this.slugManuallyEdited && generated.title !== undefined) {
        this.recomputeSlugFromTitle();
        this.updateSlugStatusUI();
      }

      new Notice(`AI 已生成并更新 ${updatedCount} 个字段。`);
    } catch (err) {
      new Notice((err as Error).message);
    } finally {
      this.isGeneratingAI = false;
      this.renderFrontmatterForm();
      void originalLabel;
    }
  }
}
