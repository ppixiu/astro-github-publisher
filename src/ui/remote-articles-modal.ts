import { App, Modal, Notice, setTooltip, Setting, TFile, TFolder } from "obsidian";
import { stringify as stringifyYaml } from "yaml";
import { normalizeRepoDirectory } from "../astro/config-parser";
import {
  importRemoteArticleToVault,
  normalizeVaultPath,
  type VaultWriteAdapter,
} from "../markdown/remote-importer";
import type AstroGitHubPublisherPlugin from "../main";
import type { RemoteArticleSummary } from "../types";

export class RemoteArticlesModal extends Modal {
  private selectedCollectionName = "";
  private repoDir = "";
  private articles: RemoteArticleSummary[] = [];
  private selectedSlugs = new Set<string>();
  private inspectedArticle: RemoteArticleSummary | null = null;
  private searchQuery = "";
  private isScanning = false;
  private isImporting = false;
  private statusMessage = "";
  private statusKind: "info" | "warn" | "error" = "info";

  private localTargetFolder = "";
  private includeAttachments = true;
  private createArticleSubfolder = true;
  private overwriteExisting = false;

  private repoDirInputEl!: HTMLInputElement;
  private statusEl!: HTMLElement;
  private contentAreaEl!: HTMLElement;
  private importBtnEl!: HTMLButtonElement;

  constructor(
    app: App,
    private readonly plugin: AstroGitHubPublisherPlugin,
    initialLocalFolder?: string
  ) {
    super(app);
    if (initialLocalFolder !== undefined) {
      this.localTargetFolder = normalizeVaultPath(initialLocalFolder);
    }
  }

  onOpen(): void {
    void this.initializeModal();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private async initializeModal(): Promise<void> {
    const { contentEl } = this;
    const t = this.plugin.getStrings();
    this.setTitle(t.remoteModalTitle);
    contentEl.empty();
    contentEl.addClass("astro-pub-modal", "astro-pub-remote-modal");

    if (
      !this.plugin.settings.repoConfig ||
      this.plugin.settings.repoConfig.collections.length === 0
    ) {
      const loadingEl = contentEl.createDiv({ cls: "astro-pub-info-box" });
      loadingEl.setText(t.modalDetectingConfig);
      try {
        await this.plugin.refreshAstroRepoConfig();
      } catch {
        // Allow manual directory input even if config auto-detection fails
      }
      loadingEl.remove();
    }

    const collections = this.plugin.settings.repoConfig?.collections ?? [];
    const activeCol =
      collections.find((c) => c.name === this.plugin.settings.selectedCollection) ??
      collections[0];
    this.selectedCollectionName = activeCol?.name ?? "";
    this.repoDir = activeCol
      ? normalizeRepoDirectory(
          this.plugin.settings.directoryOverrides[activeCol.name] || activeCol.directory
        )
      : "src/content/blog";

    if (!this.localTargetFolder) {
      this.localTargetFolder = this.selectedCollectionName
        ? `Astro-Import/${this.selectedCollectionName}`
        : "Astro-Import";
    }

    this.renderSourceControls(contentEl);
    this.statusEl = contentEl.createDiv({ cls: "astro-pub-remote-status" });
    this.contentAreaEl = contentEl.createDiv({ cls: "astro-pub-remote-body" });
    this.renderImportControls(contentEl);

    await this.scanRemoteArticles();
  }

  private renderSourceControls(parent: HTMLElement): void {
    const t = this.plugin.getStrings();
    const collections = this.plugin.settings.repoConfig?.collections ?? [];

    if (collections.length > 0) {
      new Setting(parent)
        .setName(t.remoteCollectionName)
        .setDesc(t.remoteCollectionDesc)
        .addDropdown((dd) => {
          for (const c of collections) {
            const dir = this.plugin.settings.directoryOverrides[c.name] || c.directory;
            dd.addOption(c.name, `${c.name} → ${dir}`);
          }
          dd.setValue(this.selectedCollectionName);
          dd.onChange((val) => {
            this.selectedCollectionName = val;
            const col = collections.find((c) => c.name === val);
            if (col) {
              this.repoDir = normalizeRepoDirectory(
                this.plugin.settings.directoryOverrides[col.name] || col.directory
              );
              if (this.repoDirInputEl) {
                this.repoDirInputEl.value = this.repoDir;
              }
            }
            void this.scanRemoteArticles();
          });
        });
    }

    const dirSetting = new Setting(parent)
      .setName(t.remoteTargetDirName)
      .setDesc(t.remoteTargetDirDesc);

    dirSetting.addText((text) => {
      this.repoDirInputEl = text.inputEl;
      text
        .setPlaceholder("src/content/blog")
        .setValue(this.repoDir)
        .onChange((val) => {
          this.repoDir = normalizeRepoDirectory(val);
        });
    });

    dirSetting.addButton((btn) =>
      btn
        .setButtonText(t.btnScanRemote)
        .setCta()
        .onClick(() => {
          void this.scanRemoteArticles();
        })
    );
  }

  private async scanRemoteArticles(): Promise<void> {
    if (this.isScanning) return;
    const t = this.plugin.getStrings();
    const targetDir = normalizeRepoDirectory(this.repoDir);
    if (!targetDir) {
      this.statusKind = "warn";
      this.statusMessage = t.remoteEmptyDirWarn;
      this.updateStatusUI();
      return;
    }

    this.isScanning = true;
    this.inspectedArticle = null;
    this.statusKind = "info";
    this.statusMessage = t.remoteScanning(targetDir);
    this.updateStatusUI();
    this.renderMainArea();

    try {
      const client = this.plugin.createGitHubClient();
      const found = await client.listRemoteArticles(targetDir);
      this.articles = found;
      this.selectedSlugs.clear();
      this.statusKind = found.length > 0 ? "info" : "warn";
      this.statusMessage =
        found.length > 0
          ? t.remoteFoundCount(found.length, targetDir)
          : t.remoteNoneFound(targetDir);
    } catch (err) {
      this.articles = [];
      this.selectedSlugs.clear();
      this.statusKind = "error";
      this.statusMessage = t.remoteScanFailed((err as Error).message);
    } finally {
      this.isScanning = false;
      this.updateStatusUI();
      this.renderMainArea();
      this.updateImportButtonState();
    }
  }

  private updateStatusUI(): void {
    if (!this.statusEl) return;
    this.statusEl.empty();
    if (!this.statusMessage) return;

    const cls =
      this.statusKind === "error"
        ? "astro-pub-error-text"
        : this.statusKind === "warn"
          ? "astro-pub-warn-text"
          : "astro-pub-info-box";
    this.statusEl.createDiv({ cls, text: this.statusMessage });
  }

  private getFilteredArticles(): RemoteArticleSummary[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.articles;
    return this.articles.filter((a) => {
      const tagsText = Array.isArray(a.frontmatter.tags)
        ? a.frontmatter.tags.join(" ")
        : String(a.frontmatter.tags ?? "");
      const desc = String(a.frontmatter.description ?? a.frontmatter.summary ?? "");
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        tagsText.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q)
      );
    });
  }

  private findLinkedLocalNote(slug: string): string | null {
    for (const rec of Object.values(this.plugin.settings.publishedHistory)) {
      if (rec.slug === slug && this.app.vault.getAbstractFileByPath(rec.notePath)) {
        return rec.notePath;
      }
    }
    return null;
  }

  private renderMainArea(): void {
    if (!this.contentAreaEl) return;
    this.contentAreaEl.empty();

    if (this.isScanning) {
      return;
    }

    if (this.inspectedArticle) {
      this.renderArticleDetail(this.inspectedArticle);
      return;
    }

    this.renderArticleList();
  }

  private renderArticleList(): void {
    const t = this.plugin.getStrings();
    if (this.articles.length === 0) return;

    const toolbar = this.contentAreaEl.createDiv({ cls: "astro-pub-remote-toolbar" });
    const searchInput = toolbar.createEl("input", {
      type: "text",
      cls: "astro-pub-remote-search",
      placeholder: t.remoteSearchPlaceholder,
    });
    searchInput.value = this.searchQuery;
    searchInput.addEventListener("input", () => {
      this.searchQuery = searchInput.value;
      this.renderArticleRows(listWrap);
    });

    const filtered = this.getFilteredArticles();
    const selectAllBtn = toolbar.createEl("button", { text: t.btnSelectAll });
    selectAllBtn.addEventListener("click", () => {
      for (const a of this.getFilteredArticles()) {
        this.selectedSlugs.add(a.slug);
      }
      this.renderArticleRows(listWrap);
      this.updateImportButtonState();
    });

    const clearBtn = toolbar.createEl("button", { text: t.btnDeselectAll });
    clearBtn.addEventListener("click", () => {
      this.selectedSlugs.clear();
      this.renderArticleRows(listWrap);
      this.updateImportButtonState();
    });

    const listWrap = this.contentAreaEl.createDiv({ cls: "astro-pub-remote-list" });
    if (filtered.length === 0) {
      listWrap.createDiv({ cls: "astro-pub-muted-text", text: t.remoteFilterEmpty });
      return;
    }
    this.renderArticleRows(listWrap);
  }

  private extractDisplayDate(fm: Record<string, unknown>, keys: string[]): string {
    for (const key of keys) {
      const val = fm[key];
      if (val instanceof Date && !Number.isNaN(val.getTime())) {
        return val.toISOString().slice(0, 10);
      }
      if (typeof val === "string" && val.trim()) {
        return val.trim().slice(0, 10);
      }
    }
    return "";
  }

  private renderArticleRows(listWrap: HTMLElement): void {
    const t = this.plugin.getStrings();
    listWrap.empty();
    const filtered = this.getFilteredArticles();
    if (filtered.length === 0) {
      listWrap.createDiv({ cls: "astro-pub-muted-text", text: t.remoteFilterEmpty });
      return;
    }

    for (const article of filtered) {
      const row = listWrap.createDiv({ cls: "astro-pub-remote-item" });

      const cb = row.createEl("input", {
        type: "checkbox",
        cls: "astro-pub-remote-checkbox",
      });
      cb.checked = this.selectedSlugs.has(article.slug);
      cb.addEventListener("change", () => {
        if (cb.checked) {
          this.selectedSlugs.add(article.slug);
        } else {
          this.selectedSlugs.delete(article.slug);
        }
        this.updateImportButtonState();
      });

      const info = row.createDiv({ cls: "astro-pub-remote-item-info" });
      const titleLine = info.createDiv({ cls: "astro-pub-remote-item-title-line" });
      titleLine.createSpan({ cls: "astro-pub-remote-item-title", text: article.title });
      titleLine.createSpan({
        cls: "astro-pub-remote-tag",
        text: article.kind === "folder" ? article.markdownFileName : "file",
      });
      if (article.frontmatter.draft === true) {
        titleLine.createSpan({ cls: "astro-pub-remote-tag is-draft", text: "draft" });
      }
      const linkedLocal = this.findLinkedLocalNote(article.slug);
      if (linkedLocal) {
        const linkedBadge = titleLine.createSpan({
          cls: "astro-pub-remote-tag is-linked",
          text: t.remoteLocalLinkedBadge,
        });
        setTooltip(linkedBadge, linkedLocal);
      }

      const metaParts: string[] = [`slug: ${article.slug}`];
      const pubDate = this.extractDisplayDate(article.frontmatter, [
        "pubDate",
        "publishedAt",
        "publishDate",
        "date",
      ]);
      if (pubDate) metaParts.push(`${t.remoteMetaDate}: ${pubDate}`);
      if (Array.isArray(article.frontmatter.tags) && article.frontmatter.tags.length > 0) {
        metaParts.push(`${t.remoteMetaTags}: ${article.frontmatter.tags.join(", ")}`);
      }
      info.createDiv({ cls: "astro-pub-remote-item-meta", text: metaParts.join(" · ") });

      const actions = row.createDiv({ cls: "astro-pub-remote-item-actions" });
      const inspectBtn = actions.createEl("button", { text: t.btnInspectArticle });
      inspectBtn.addEventListener("click", () => {
        void this.openArticleDetail(article);
      });

      const dlBtn = actions.createEl("button", { text: t.btnImportOne });
      dlBtn.addEventListener("click", () => {
        void this.importArticles([article]);
      });
    }
  }

  private async openArticleDetail(article: RemoteArticleSummary): Promise<void> {
    this.inspectedArticle = article;
    this.renderMainArea();

    if (article.kind === "folder" && !article.attachments) {
      try {
        const client = this.plugin.createGitHubClient();
        article.attachments = await client.getRemoteArticleAttachments(article);
        if (this.inspectedArticle?.slug === article.slug) {
          this.renderMainArea();
        }
      } catch {
        // Keep detail view visible even if attachment listing fails
      }
    }
  }

  private renderArticleDetail(article: RemoteArticleSummary): void {
    const t = this.plugin.getStrings();
    const wrap = this.contentAreaEl.createDiv({ cls: "astro-pub-remote-detail" });

    const topBar = wrap.createDiv({ cls: "astro-pub-remote-detail-top" });
    const backBtn = topBar.createEl("button", { text: t.btnBackToList });
    backBtn.addEventListener("click", () => {
      this.inspectedArticle = null;
      this.renderMainArea();
    });

    const rightBtns = topBar.createDiv({ cls: "astro-pub-remote-detail-actions" });
    const openLink = rightBtns.createEl("a", {
      text: t.btnOpenOnGitHub,
      href: article.htmlUrl,
      cls: "astro-pub-link-btn",
    });
    openLink.setAttr("target", "_blank");
    openLink.setAttr("rel", "noopener noreferrer");

    const importBtn = rightBtns.createEl("button", {
      text: t.btnImportThisArticle,
      cls: "mod-cta",
    });
    importBtn.addEventListener("click", () => {
      void this.importArticles([article]);
    });

    wrap.createEl("h3", { text: article.title });

    const metaGrid = wrap.createDiv({ cls: "astro-pub-remote-meta-grid" });
    const addMeta = (label: string, value: string) => {
      if (!value) return;
      const cell = metaGrid.createDiv({ cls: "astro-pub-remote-meta-item" });
      cell.createSpan({ cls: "astro-pub-remote-meta-label", text: label });
      cell.createSpan({ cls: "astro-pub-remote-meta-value", text: value });
    };

    addMeta(t.remoteDetailSlug, article.slug);
    addMeta(t.remoteDetailPath, article.markdownPath);
    addMeta(
      t.remoteDetailFormat,
      article.kind === "folder" ? `${article.markdownFileName} (folder)` : article.markdownFileName
    );
    addMeta(
      t.remoteDetailPubDate,
      this.extractDisplayDate(article.frontmatter, ["pubDate", "publishedAt", "publishDate", "date"])
    );
    addMeta(
      t.remoteDetailUpdatedDate,
      this.extractDisplayDate(article.frontmatter, ["updatedDate", "updatedAt", "lastmod"])
    );
    addMeta(
      t.remoteDetailDraft,
      article.frontmatter.draft !== undefined ? String(article.frontmatter.draft) : ""
    );
    addMeta(
      t.remoteDetailTags,
      Array.isArray(article.frontmatter.tags)
        ? article.frontmatter.tags.join(", ")
        : String(article.frontmatter.tags ?? "")
    );
    addMeta(
      t.remoteDetailDescription,
      String(article.frontmatter.description ?? article.frontmatter.summary ?? "")
    );
    addMeta(t.remoteDetailWordCount, String(article.body.trim().length));
    const linked = this.findLinkedLocalNote(article.slug);
    if (linked) {
      addMeta(t.remoteDetailLocalNote, linked);
    }

    if (article.kind === "folder") {
      wrap.createEl("h4", { text: t.remoteDetailAttachmentsHeading });
      if (!article.attachments) {
        wrap.createDiv({ cls: "astro-pub-muted-text", text: t.remoteLoadingAttachments });
      } else if (article.attachments.length === 0) {
        wrap.createDiv({ cls: "astro-pub-muted-text", text: t.remoteNoAttachments });
      } else {
        const ul = wrap.createEl("ul", { cls: "astro-pub-attachment-list" });
        for (const att of article.attachments) {
          const sizeLabel =
            att.size !== undefined ? ` (${Math.max(1, Math.round(att.size / 1024))} KB)` : "";
          ul.createEl("li", { text: `${att.name}${sizeLabel}` });
        }
      }
    }

    wrap.createEl("h4", { text: t.remoteDetailFrontmatterHeading });
    const fmYaml = stringifyYaml(article.frontmatter, { lineWidth: 0 }).trim();
    wrap.createEl("pre", {
      cls: "astro-pub-remote-pre",
      text: fmYaml || "(empty)",
    });

    wrap.createEl("h4", { text: t.remoteDetailBodyPreviewHeading });
    const snippet = article.body.trim().slice(0, 800);
    wrap.createEl("pre", {
      cls: "astro-pub-remote-pre",
      text: snippet + (article.body.trim().length > 800 ? "\n..." : ""),
    });
  }

  private renderImportControls(parent: HTMLElement): void {
    const t = this.plugin.getStrings();
    const box = parent.createDiv({ cls: "astro-pub-remote-import-box" });
    box.createEl("h3", { text: t.remoteImportHeading });

    const datalistId = "astro-pub-vault-folders";
    const datalist = box.createEl("datalist", { attr: { id: datalistId } });
    const folders = this.app.vault
      .getAllLoadedFiles()
      .filter((f): f is TFolder => f instanceof TFolder && f.path !== "/")
      .map((f) => f.path)
      .sort((a, b) => a.localeCompare(b));
    for (const folderPath of folders) {
      datalist.createEl("option", { value: folderPath });
    }

    new Setting(box)
      .setName(t.remoteLocalDirName)
      .setDesc(t.remoteLocalDirDesc)
      .addText((text) => {
        text.inputEl.setAttr("list", datalistId);
        text
          .setPlaceholder("Astro-Import/blog")
          .setValue(this.localTargetFolder)
          .onChange((val) => {
            this.localTargetFolder = normalizeVaultPath(val);
          });
      });

    new Setting(box)
      .setName(t.remoteIncludeAttachmentsName)
      .setDesc(t.remoteIncludeAttachmentsDesc)
      .addToggle((tg) =>
        tg.setValue(this.includeAttachments).onChange((v) => {
          this.includeAttachments = v;
        })
      );

    new Setting(box)
      .setName(t.remoteSubfolderName)
      .setDesc(t.remoteSubfolderDesc)
      .addToggle((tg) =>
        tg.setValue(this.createArticleSubfolder).onChange((v) => {
          this.createArticleSubfolder = v;
        })
      );

    new Setting(box)
      .setName(t.remoteOverwriteLocalName)
      .setDesc(t.remoteOverwriteLocalDesc)
      .addToggle((tg) =>
        tg.setValue(this.overwriteExisting).onChange((v) => {
          this.overwriteExisting = v;
        })
      );

    const footerEl = parent.createDiv({ cls: "astro-pub-modal-footer" });
    const closeBtn = footerEl.createEl("button", { text: t.btnClose });
    closeBtn.addEventListener("click", () => this.close());

    this.importBtnEl = footerEl.createEl("button", {
      text: t.btnImportSelected(0),
      cls: "mod-cta",
    });
    this.importBtnEl.disabled = true;
    this.importBtnEl.addEventListener("click", () => {
      const targets = this.articles.filter((a) => this.selectedSlugs.has(a.slug));
      void this.importArticles(targets);
    });
  }

  private updateImportButtonState(): void {
    if (!this.importBtnEl) return;
    const t = this.plugin.getStrings();
    const count = this.selectedSlugs.size;
    this.importBtnEl.disabled = this.isImporting || this.isScanning || count === 0;
    this.importBtnEl.setText(
      this.isImporting ? t.btnImporting : t.btnImportSelected(count)
    );
  }

  private createObsidianVaultAdapter(): VaultWriteAdapter {
    const { vault } = this.app;
    return {
      exists: (path: string) => {
        return Promise.resolve(Boolean(vault.getAbstractFileByPath(path)));
      },
      ensureFolder: async (folderPath: string) => {
        const clean = normalizeVaultPath(folderPath);
        if (!clean) return;
        const parts = clean.split("/").filter(Boolean);
        let current = "";
        for (const part of parts) {
          current = current ? `${current}/${part}` : part;
          if (!vault.getAbstractFileByPath(current)) {
            await vault.createFolder(current);
          }
        }
      },
      writeText: async (path: string, content: string, overwrite: boolean) => {
        const existing = vault.getAbstractFileByPath(path);
        if (existing instanceof TFile) {
          if (overwrite) {
            await vault.modify(existing, content);
          }
          return;
        }
        await vault.create(path, content);
      },
      writeBinary: async (path: string, data: Uint8Array, overwrite: boolean) => {
        const buffer = data.buffer.slice(
          data.byteOffset,
          data.byteOffset + data.byteLength
        ) as ArrayBuffer;
        const existing = vault.getAbstractFileByPath(path);
        if (existing instanceof TFile) {
          if (overwrite) {
            await vault.modifyBinary(existing, buffer);
          }
          return;
        }
        await vault.createBinary(path, buffer);
      },
    };
  }

  private async importArticles(targets: RemoteArticleSummary[]): Promise<void> {
    if (this.isImporting || targets.length === 0) return;
    const t = this.plugin.getStrings();

    this.isImporting = true;
    this.updateImportButtonState();

    const client = this.plugin.createGitHubClient();
    const vaultAdapter = this.createObsidianVaultAdapter();
    let importedCount = 0;
    let skippedCount = 0;
    let totalAttachments = 0;
    let failedCount = 0;

    try {
      for (const article of targets) {
        try {
          const result = await importRemoteArticleToVault({
            article,
            options: {
              targetFolder: this.localTargetFolder,
              includeAttachments: this.includeAttachments,
              createArticleSubfolder: this.createArticleSubfolder,
              overwriteExisting: this.overwriteExisting,
            },
            vault: vaultAdapter,
            fetchAttachments: (a) => client.getRemoteArticleAttachments(a),
            fetchFileBytes: async (path, sha) => {
              const res = await client.getFileBytes(path, sha);
              return res ? res.data : null;
            },
          });

          if (result.status === "imported") {
            importedCount++;
            totalAttachments += result.attachmentCount;
            if (this.selectedCollectionName) {
              const historyKey = `${this.selectedCollectionName}::${result.notePath}`;
              this.plugin.settings.publishedHistory[historyKey] = {
                notePath: result.notePath,
                collectionName: this.selectedCollectionName,
                targetDir: normalizeRepoDirectory(this.repoDir),
                slug: article.slug,
                title: article.title,
                lastPublishedAt: Date.now(),
                commitSha: article.sha,
              };
            }
          } else {
            skippedCount++;
          }
        } catch {
          failedCount++;
        }
      }

      if (importedCount > 0) {
        await this.plugin.saveSettings();
      }

      new Notice(
        t.noticeRemoteImportSummary(importedCount, skippedCount, totalAttachments, failedCount)
      );
      this.renderMainArea();
    } finally {
      this.isImporting = false;
      this.updateImportButtonState();
    }
  }
}
