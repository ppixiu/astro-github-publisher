import { App, Modal, Notice, setTooltip, Setting, TFile } from "obsidian";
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
  ExistingRemoteArticleInfo,
  NoteContext,
  ResolvedFieldValue,
} from "../types";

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
  private existingArticleMap = new Map<string, ExistingRemoteArticleInfo>();
  private activeRemoteArticle: ExistingRemoteArticleInfo | null = null;
  private useRemoteFrontmatter = true;
  private slugLookupSeq = 0;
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
    const t = this.plugin.getStrings();
    this.setTitle(t.modalTitle(this.file.basename));
    contentEl.empty();
    contentEl.addClass("astro-pub-modal");

    // If repoConfig is missing, try to auto-detect first
    if (!this.plugin.settings.repoConfig || this.plugin.settings.repoConfig.collections.length === 0) {
      const loadingEl = contentEl.createDiv({ cls: "astro-pub-info-box" });
      loadingEl.setText(t.modalDetectingConfig);
      try {
        await this.plugin.refreshAstroRepoConfig();
      } catch (err) {
        loadingEl.setText(t.modalDetectFailed((err as Error).message));
        return;
      }
      contentEl.empty();
    }

    const collections = this.plugin.settings.repoConfig?.collections ?? [];
    if (collections.length === 0) {
      contentEl.createDiv({
        cls: "astro-pub-warn-text",
        text: t.modalNoCollections,
      });
      return;
    }

    this.selectedCollectionName =
      collections.find((c) => c.name === this.plugin.settings.selectedCollection)?.name ??
      collections[0].name;
    this.useRemoteFrontmatter =
      this.plugin.settings.publishOptions.preferRemoteFrontmatter ?? true;

    this.renderCollectionSelector(contentEl, collections);
    this.renderSlugSection(contentEl);

    this.formContainerEl = contentEl.createDiv({ cls: "astro-pub-form-section" });
    this.previewContainerEl = contentEl.createDiv({ cls: "astro-pub-preview-section" });

    const footerEl = contentEl.createDiv({ cls: "astro-pub-modal-footer" });
    const cancelBtn = footerEl.createEl("button", { text: t.btnCancel });
    cancelBtn.addEventListener("click", () => this.close());

    this.publishBtnEl = footerEl.createEl("button", {
      text: t.btnPublish,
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
    const t = this.plugin.getStrings();
    new Setting(parent)
      .setName(t.modalTargetCollectionName)
      .setDesc(t.modalConfigFileDesc(this.plugin.settings.repoConfig?.contentConfigPath))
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
            this.existingArticleMap.clear();
            this.activeRemoteArticle = null;
            this.recomputeForCollection();
            await this.refreshRepoFolderState();
          })();
        });
      });
  }

  private renderSlugSection(parent: HTMLElement): void {
    const t = this.plugin.getStrings();
    const slugSetting = new Setting(parent)
      .setName(t.modalSlugName)
      .setDesc(t.modalSlugDesc);

    slugSetting.addText((text) => {
      this.slugInputEl = text.inputEl;
      text.setPlaceholder("my-article-slug").onChange((val) => {
        this.slug = val.trim().toLowerCase();
        this.slugManuallyEdited = true;
        this.updateSlugStatusUI();
        void this.syncActiveRemoteArticleForSlug(this.slug);
      });
    });

    slugSetting.addButton((btn) =>
      btn.setButtonText(t.btnRegenerateSlug).onClick(() => {
        this.slugManuallyEdited = false;
        this.recomputeSlugFromTitle();
        this.updateSlugStatusUI();
        void this.syncActiveRemoteArticleForSlug(this.slug);
      })
    );

    this.slugStatusEl = parent.createDiv({ cls: "astro-pub-slug-status" });
  }

  private recomputeForCollection(options?: {
    preserveManual?: boolean;
    recomputeSlug?: boolean;
  }): void {
    const preserveManual = options?.preserveManual ?? false;
    const recomputeSlug = options?.recomputeSlug ?? true;

    const prevEdits = new Map<string, ResolvedFieldValue>();
    if (preserveManual) {
      for (const item of this.resolvedFields) {
        if (item.source === "manual" || item.source === "ai") {
          prevEdits.set(item.field.name, {
            ...item,
            value: this.manualValues[item.field.name],
          });
        }
      }
    }

    const col = this.getActiveCollection();
    const fieldsWithDescriptions = applyCustomFieldDescriptions(
      col.fields,
      col.name,
      this.plugin.settings.fieldDescriptions
    );
    const remoteFm = this.useRemoteFrontmatter
      ? (this.activeRemoteArticle?.frontmatter ?? null)
      : null;

    this.resolvedFields = resolveFrontmatterFields(
      fieldsWithDescriptions,
      col.name,
      this.noteContext,
      this.plugin.settings.autoFillRules,
      remoteFm
    );

    if (preserveManual && prevEdits.size > 0) {
      this.resolvedFields = this.resolvedFields.map((item) => {
        const edited = prevEdits.get(item.field.name);
        return edited ? edited : item;
      });
    }

    this.manualValues = {};
    for (const item of this.resolvedFields) {
      this.manualValues[item.field.name] = item.value;
    }

    // Preserve any existing custom frontmatter if option enabled (remote takes priority)
    this.customFields = {};
    if (this.plugin.settings.publishOptions.preserveExtraFrontmatter) {
      const schemaNames = new Set(col.fields.map((f) => f.name));
      const mergedExtra = {
        ...this.noteContext.frontmatter,
        ...(remoteFm ?? {}),
      };
      for (const [k, v] of Object.entries(mergedExtra)) {
        if (!schemaNames.has(k) && v !== undefined && v !== null) {
          this.customFields[k] = Array.isArray(v) ? v.join(", ") : String(v);
        }
      }
    }

    if (recomputeSlug) {
      this.recomputeSlugFromTitle();
    }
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
    const t = this.plugin.getStrings();
    this.repoCheckStatus = "checking";
    this.repoCheckNote = t.modalCheckingRepo;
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

      const { folderTitleMap, articleMap } = await client.inspectExistingArticles(
        this.getTargetDirectory(),
        [baseSlug, prevSlug, this.slug].filter(Boolean)
      );
      this.existingFolderMap = folderTitleMap;
      this.existingArticleMap = articleMap;

      this.repoCheckStatus = "ready";
      if (!this.slugManuallyEdited) {
        this.recomputeSlugFromTitle();
      } else {
        const existingTitle = this.existingFolderMap.get(this.slug);
        this.isOverwrite =
          existingTitle !== undefined && existingTitle?.trim() === title.trim();
      }

      await this.syncActiveRemoteArticleForSlug(this.slug);
    } catch (err) {
      this.repoCheckStatus = "error";
      this.repoCheckNote = t.modalRepoCheckError((err as Error).message);
      this.updateSlugStatusUI();
    }
  }

  private async syncActiveRemoteArticleForSlug(targetSlug: string): Promise<void> {
    const seq = ++this.slugLookupSeq;
    let matched: ExistingRemoteArticleInfo | null = null;

    if (
      this.repoCheckStatus === "ready" &&
      targetSlug &&
      isValidCleanSlug(targetSlug) &&
      this.existingFolderMap?.has(targetSlug)
    ) {
      matched = this.existingArticleMap.get(targetSlug) ?? null;
      if (!matched) {
        try {
          const client = this.plugin.createGitHubClient();
          matched = await client.getExistingRemoteArticle(
            this.getTargetDirectory(),
            targetSlug
          );
          if (seq !== this.slugLookupSeq) return;
          if (matched) {
            this.existingArticleMap.set(targetSlug, matched);
            if (this.existingFolderMap) {
              this.existingFolderMap.set(targetSlug, matched.title);
            }
          }
        } catch {
          if (seq !== this.slugLookupSeq) return;
        }
      }
    }

    const prevMatchedSlug = this.activeRemoteArticle?.slug ?? null;
    this.activeRemoteArticle = matched;

    if (matched && !this.isOverwrite) {
      const title = this.getArticleTitle();
      this.isOverwrite = matched.title !== null && matched.title.trim() === title.trim();
    }

    if (prevMatchedSlug !== (matched?.slug ?? null)) {
      this.recomputeForCollection({ preserveManual: true, recomputeSlug: false });
    } else {
      this.updateSlugStatusUI();
    }
  }

  private updateSlugStatusUI(): void {
    if (!this.slugStatusEl) return;
    const t = this.plugin.getStrings();
    this.slugStatusEl.empty();

    const targetDir = this.getTargetDirectory();
    const fullPath = `${targetDir}/${this.slug || "<invalid>"}/index.md`;
    this.slugStatusEl.createDiv({
      cls: "astro-pub-target-path",
      text: t.modalTargetPath(fullPath),
    });

    if (!isValidCleanSlug(this.slug)) {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-error-text",
        text: t.modalInvalidSlug,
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
        text: t.modalOverwriteBadge,
      });
    } else if (this.existingFolderMap?.has(this.slug)) {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-warn-text",
        text: t.modalCollisionWarning,
      });
    } else {
      this.slugStatusEl.createDiv({
        cls: "astro-pub-badge-new",
        text: t.modalNewPublishBadge,
      });
    }

    if (this.activeRemoteArticle) {
      const remoteBanner = this.slugStatusEl.createDiv({
        cls: "astro-pub-remote-fm-banner",
      });
      const label = remoteBanner.createEl("label", {
        cls: "astro-pub-inline-check",
      });
      const cb = label.createEl("input", { type: "checkbox" });
      cb.checked = this.useRemoteFrontmatter;
      label.createSpan({
        text: t.modalPreferRemoteFrontmatterToggle(this.activeRemoteArticle.markdownPath),
      });
      cb.addEventListener("change", () => {
        this.useRemoteFrontmatter = cb.checked;
        this.recomputeForCollection({ preserveManual: true, recomputeSlug: false });
      });
    }
  }

  private renderFrontmatterForm(): void {
    const t = this.plugin.getStrings();
    this.formContainerEl.empty();

    const headerBar = this.formContainerEl.createDiv({ cls: "astro-pub-form-header" });
    headerBar.createEl("h3", { text: t.modalFrontmatterHeading });

    if (this.resolvedFields.length > 0) {
      const aiActions = headerBar.createDiv({ cls: "astro-pub-ai-actions" });
      const fillMissingBtn = aiActions.createEl("button", {
        text: t.btnAIFillMissing,
      });
      setTooltip(fillMissingBtn, t.btnAIFillMissingTitle);
      fillMissingBtn.disabled = this.isGeneratingAI;
      fillMissingBtn.addEventListener("click", () => {
        void this.handleAIGenerate(true);
      });

      const fillAllBtn = aiActions.createEl("button", {
        text: t.btnAIFillAll,
      });
      setTooltip(fillAllBtn, t.btnAIFillAllTitle);
      fillAllBtn.disabled = this.isGeneratingAI;
      fillAllBtn.addEventListener("click", () => {
        void this.handleAIGenerate(false);
      });
    }

    if (this.resolvedFields.length === 0) {
      this.formContainerEl.createEl("p", {
        cls: "setting-item-description",
        text: t.modalNoSchemaInModal,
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
        text: t.sourceBadgeLabels[item.source],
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
          badge.setText(t.sourceBadgeLabels.manual);
          toggleWrap.querySelector("span")!.setText(cb.checked ? "true" : "false");
          updateValidation(cb.checked);
        });
      } else if (field.type === "enum" && field.enumValues?.length) {
        const select = row.createEl("select", { cls: "astro-pub-input" });
        if (!field.required) {
          select.createEl("option", { value: "", text: t.modalSelectEmptyOption });
        }
        for (const opt of field.enumValues) {
          select.createEl("option", { value: opt, text: opt });
        }
        select.value = currentVal !== undefined ? String(currentVal) : "";
        select.addEventListener("change", () => {
          item.source = "manual";
          badge.setText(t.sourceBadgeLabels.manual);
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
          badge.setText(t.sourceBadgeLabels.manual);
          updateValidation(textarea.value);
        });
      } else {
        const input = row.createEl("input", {
          type: field.type === "number" ? "number" : "text",
          cls: "astro-pub-input",
        });
        if (field.type === "array") {
          input.placeholder = t.modalArrayPlaceholder;
          input.value = Array.isArray(currentVal)
            ? currentVal.join(", ")
            : currentVal !== undefined
              ? String(currentVal)
              : "";
        } else {
          input.placeholder =
            field.type === "date"
              ? "YYYY-MM-DD"
              : field.description ?? t.modalInputPlaceholder(field.name);
          input.value = currentVal !== undefined ? String(currentVal) : "";
        }
        input.addEventListener("input", () => {
          item.source = "manual";
          badge.setText(t.sourceBadgeLabels.manual);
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
    const t = this.plugin.getStrings();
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
      text: t.modalAttachmentsHeading(preview.attachments.length),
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
        text: t.modalNoAttachments,
      });
    }

    if (preview.warnings.length > 0) {
      const warnBox = this.previewContainerEl.createDiv({ cls: "astro-pub-warn-text" });
      warnBox.setText(t.modalConversionWarnings(preview.warnings.join("; ")));
    }
  }

  private async handlePublish(): Promise<void> {
    if (this.isPublishing) return;
    const t = this.plugin.getStrings();

    if (!isValidCleanSlug(this.slug)) {
      new Notice(t.noticeInvalidSlugPublish);
      return;
    }

    const col = this.getActiveCollection();
    const finalFrontmatter = this.buildFinalFrontmatterObject();

    // Validate all schema fields
    for (const field of col.fields) {
      const check = validateFieldValue(finalFrontmatter[field.name], field);
      if (!check.valid) {
        new Notice(check.error ?? t.noticeValidationFailed(field.name));
        return;
      }
    }

    this.isPublishing = true;
    this.publishBtnEl.disabled = true;
    this.publishBtnEl.setText(t.btnPublishing);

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

      const preservedFileNames = new Set<string>();
      for (const val of Object.values(converted.frontmatter)) {
        if (typeof val === "string") {
          const m = val.trim().match(/^\.\/([^/?#]+)$/);
          if (m) preservedFileNames.add(m[1]);
        }
      }

      const client = this.plugin.createGitHubClient();
      const result = await client.publishArticleAtomic({
        collectionDir: targetDir,
        slug: this.slug,
        markdownContent: converted.markdown,
        attachments: converted.attachments,
        commitMessage,
        cleanupStaleAttachments:
          this.plugin.settings.publishOptions.cleanupStaleAttachments,
        preservedFileNames: Array.from(preservedFileNames),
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
        t.noticePublishSuccess(
          this.isOverwrite,
          result.articleFolderPath,
          converted.attachments.length
        )
      );
      this.close();
    } catch (err) {
      new Notice(t.noticePublishFailed((err as Error).message));
    } finally {
      this.isPublishing = false;
      if (this.publishBtnEl) {
        this.publishBtnEl.disabled = false;
        this.publishBtnEl.setText(t.btnPublish);
      }
    }
  }

  private async handleAIGenerate(onlyMissing: boolean): Promise<void> {
    if (this.isGeneratingAI) return;
    const t = this.plugin.getStrings();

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
      new Notice(t.noticeNoEmptyFieldsForAI);
      return;
    }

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
        item.sourceDetail = t.aiSourceDetail(this.plugin.settings.ai.model);
        item.valid = check.valid;
        item.validationError = check.error;
        updatedCount++;
      }

      if (!this.slugManuallyEdited && generated.title !== undefined) {
        this.recomputeSlugFromTitle();
        this.updateSlugStatusUI();
      }

      new Notice(t.noticeAIGenerated(updatedCount));
    } catch (err) {
      new Notice((err as Error).message);
    } finally {
      this.isGeneratingAI = false;
      this.renderFrontmatterForm();
    }
  }
}
