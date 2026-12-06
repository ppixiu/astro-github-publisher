import { App, Modal, Notice } from "obsidian";
import type AstroGitHubPublisherPlugin from "../main";

export class ImportSettingsModal extends Modal {
  private jsonText = "";

  constructor(
    app: App,
    private readonly plugin: AstroGitHubPublisherPlugin,
    private readonly onConfirmImport: (rawJson: string) => Promise<void>
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    const t = this.plugin.getStrings();
    this.setTitle(t.importModalTitle);
    contentEl.empty();
    contentEl.addClass("astro-pub-modal");

    contentEl.createEl("p", {
      cls: "setting-item-description",
      text: t.importModalDesc,
    });

    const textarea = contentEl.createEl("textarea", {
      cls: "astro-pub-input astro-pub-import-textarea",
      attr: { placeholder: t.importModalPlaceholder },
    });
    textarea.rows = 12;
    textarea.addEventListener("input", () => {
      this.jsonText = textarea.value;
    });

    const footerEl = contentEl.createDiv({ cls: "astro-pub-modal-footer" });
    const cancelBtn = footerEl.createEl("button", { text: t.btnCancel });
    cancelBtn.addEventListener("click", () => this.close());

    const importBtn = footerEl.createEl("button", {
      text: t.btnConfirmImport,
      cls: "mod-cta",
    });
    importBtn.addEventListener("click", () => {
      void (async () => {
        if (!this.jsonText.trim()) {
          new Notice(t.noticeImportEmptyText);
          return;
        }
        try {
          await this.onConfirmImport(this.jsonText);
          this.close();
        } catch (err) {
          new Notice(t.noticeImportConfigFailed((err as Error).message));
        }
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
