# Astro GitHub Publisher

**English** | [简体中文](#简体中文)

An Obsidian plugin (desktop & mobile) for publishing notes and local attachments directly to an Astro GitHub repository, and inspecting or importing existing published articles back into your Obsidian vault.

---

## Features

- **Automatic Astro Config & Schema Detection**: Scans `astro.config.*` and `src/content.config.*` / `src/content/config.*` (including cross-file imported schemas and `tsconfig.json` path aliases) to extract `defineCollection` directories and Zod schema fields.
- **Smart Frontmatter Mapping & Auto-Fill Rules**: Matches exact keys and common aliases, infers defaults (title, excerpt, dates, inline `#tags`, first image), and supports configurable rules (`pinyinSlug`, `titleSlug`, `shortHash`, `folderName`, `wordCount`, `readingTime`, `template`, etc.).
- **Prefer Remote Frontmatter on Update**: When re-publishing or updating an existing article detected in the target repository directory, remote frontmatter values are prioritized by default while only missing fields are filled locally.
- **Published Articles Detection & Vault Import**: Scans target repository directories (both folder-based `index.md`/`index.mdx` and flat `.md`/`.mdx` posts), lets you inspect full article metadata, attachments, frontmatter, and body previews, and download selected articles (with attachments) into a chosen Obsidian folder.
- **Atomic GitHub Commits & Clean Directories**: Bundles `index.md` and referenced local attachments into `<collectionDir>/<slug>/index.md` in a single atomic commit via GitHub's Git Data API, with optional stale-attachment cleanup.
- **Astro-Compatible Markdown Conversion**: Resolves `![[...]]` and local `![](...)` assets to `./filename.ext`, strips `%%comments%%` and `^block-ids`, converts `==highlights==` to `<mark>`, converts Obsidian callouts (`blockquote`, `gfm-alert`, or `keep`), and preserves code blocks intact.
- **Optional OpenAI-Compatible AI Generation**: Configure any OpenAI-compatible Base URL and API key, fetch models, set optional `reasoning_effort`, customize per-field descriptions, and generate missing or all frontmatter fields in the Publish modal.
- **Settings Export & Import**: Back up or migrate plugin settings via JSON file or clipboard/text. Secrets (GitHub Token / AI API key) and publish history are excluded by default on export, and existing local secrets are preserved when importing sanitized configs.
- **Bilingual Interface**: Full Simplified Chinese (`简体中文`) and English UI, including Settings, modals, and Command Palette (`Ctrl+P`) commands.

## Quick Start

1. **Configure GitHub Credentials**:
   - Open **Settings → Astro GitHub Publisher**.
   - Enter your GitHub Personal Access Token, Repository Owner, Repository Name, and Target Branch (defaults to the repository's default branch).
   - **Token permissions**: Fine-grained PAT with `Contents: Read and write` on the target repository, or Classic PAT with the `repo` scope.
2. **Detect Astro Collections**:
   - Click **Test connection** and **Detect Astro config** (or run the command `Detect / refresh Astro repository config`).
   - Optionally override collection directories, edit field descriptions for AI, or customize auto-fill rules.
3. **Publish a Note**:
   - Click the upload ribbon icon, right-click a Markdown note (`Publish to Astro GitHub`), or run `Publish current note to Astro GitHub` from the Command Palette.
   - Review/edit the slug and frontmatter (remote frontmatter is applied automatically if an existing remote article is matched), preview attachments, and publish.
4. **Inspect & Import Remote Articles**:
   - Click the download ribbon icon, right-click a vault folder (`Import remote Astro articles here`), run `Inspect / import published Astro articles`, or open it from Settings.
   - Scan a collection or custom repository path, click **View info** to inspect metadata/frontmatter/attachments, or select articles to import locally.
5. **Backup & Migrate Settings**:
   - Use **Settings import & export** in plugin settings to export a JSON file / copy JSON, or restore from a JSON file / pasted JSON.

## Requirements

- Obsidian `1.13.0` or higher (`minAppVersion: 1.13.0`).
- Supports both desktop and mobile (`isDesktopOnly: false`).

## Network & Privacy Disclosure

This plugin makes network requests only when explicitly configured and triggered by you:

1. **GitHub API (`https://api.github.com`)**: Used to verify repository access, detect Astro config/collections, list and download existing articles/attachments, and commit published notes and attachments using your configured GitHub Personal Access Token.
2. **OpenAI-Compatible API (Optional, User-Configured URL)**: Called only when you click **Fetch models** in Settings or trigger AI frontmatter generation in the Publish modal.

All settings and credentials (GitHub Token and optional AI API key) are stored locally in Obsidian's plugin data (`data.json`) and are never transmitted to any third-party server outside your configured endpoints.

## Installation

### Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/ppixiu/astro-github-publisher/releases).
2. Copy them into `<your-vault>/.obsidian/plugins/astro-github-publisher/`.
3. Enable **Astro GitHub Publisher** in Obsidian **Settings → Community plugins**.

### Build from Source
```bash
npm install
npm test
npm run build
```

---

# 简体中文

[English](#astro-github-publisher) | **简体中文**

一个支持桌面端与移动端的 Obsidian 插件，可将当前笔记及本地附件一键发布到 Astro GitHub 仓库，也支持检测、查看并下载导入远程仓库中的已发布文章到本地 Obsidian 目录。

## 核心功能

- **自动识别 Astro 配置与 Schema**：自动扫描 `astro.config.*` 与 `src/content.config.*` / `src/content/config.*`（支持跨文件导入 schema 及 `tsconfig.json` 路径别名），提取 `defineCollection` 目录和 Zod 字段定义。
- **智能 Frontmatter 对齐与自动规则**：支持精确匹配、常见别名匹配与智能推断（标题、首段摘要、创建/修改日期、正文 `#标签`、首图等），并可配置自动填充规则（如 `pinyinSlug`、`titleSlug`、`shortHash`、`folderName`、字数统计、阅读时间、模板表达式等）。
- **更新时优先使用远程 Frontmatter**：发布文章时若检测到远程仓库中已存在目标文章，默认优先沿用远程仓库的 Frontmatter 字段值，仅将缺失字段从本地规则或笔记中补充，并支持在发布弹窗内实时切换。
- **已发布文章检测、查看与本地导入**：扫描远程仓库目标目录（同时支持 `index.md`/`index.mdx` 文件夹型文章与 `.md`/`.mdx` 单文件文章），可查看文章基本信息（标题、Slug、日期、标签、摘要、字数、附件列表、完整 Frontmatter 与正文预览），并支持单篇或批量下载导入到本地指定 Obsidian 目录（含附件及引用路径适配）。
- **原子化 GitHub 提交与目录去重**：通过 GitHub Git Data API 将 `index.md` 与所有引用附件在单次 Commit 中原子提交至 `<collectionDir>/<slug>/index.md`，并支持覆盖更新时清理过期附件。
- **Astro 兼容的 Markdown 转换**：自动解析并打包 `![[...]]` 与本地 `![](...)` 附件为 `./filename.ext`，移除 `%%注释%%` 与 `^block-id`，转换 `==高亮==` 为 `<mark>`，支持 Obsidian Callout 转换（引用块 / GFM Alert / 保持原样），并保护代码块内容不被误改。
- **可选 OpenAI 兼容 AI 生成**：支持配置任意 OpenAI 兼容接口（Base URL 与 API Key）、拉取模型列表、设置推理深度（`reasoning_effort`）及自定义字段描述，在发布弹窗中一键 AI 补全空字段或重新生成全部字段。
- **配置导出与导入**：支持通过 JSON 文件或剪贴板/文本粘贴导出和恢复插件配置。默认导出不含敏感密钥（Token / API Key）与发布历史，导入脱敏配置时会自动保留本地已有密钥。
- **中英文双语界面**：支持跟随 Obsidian 语言或手动切换简体中文 / English，覆盖设置页、弹窗及命令面板（`Ctrl+P`）。

## 快速开始

1. **配置 GitHub 凭证**：
   - 打开 **设置 → Astro GitHub Publisher**。
   - 填写 GitHub Personal Access Token、仓库所有者（Owner）、仓库名称（Repository）与目标分支（留空默认使用仓库默认分支）。
   - **Token 权限要求**：Fine-grained PAT 需授予目标仓库 `Contents: Read and write` 权限；Classic PAT 需勾选 `repo` 权限。
2. **识别 Astro 集合**：
   - 点击「测试连接」与「自动识别 Astro 配置」（或在命令面板执行「识别 / 刷新 Astro 仓库配置」）。
   - 可按需覆盖集合目标目录、自定义字段 AI 描述或配置自动填充规则。
3. **发布文章**：
   - 点击左侧上传云图标、右键 Markdown 笔记（「发布到 Astro GitHub」），或通过命令面板执行「发布当前文章到 Astro GitHub」。
   - 核对或修改 Slug 与 Frontmatter（若检测到远程已有文章，将自动优先应用远程 Frontmatter），检查附件列表后点击发布。
4. **检测与导入远程仓库文章**：
   - 点击左侧下载云图标、右键仓库目录（「导入 Astro 仓库文章到此目录」）、执行「检测 / 导入 Astro 仓库已发布文章」命令，或从插件设置页打开。
   - 扫描集合或自定义目录，点击「查看信息」查看远程文章基本信息与附件，或勾选后下载导入到本地 Obsidian。
5. **配置备份与迁移**：
   - 在插件设置页「6. 配置导入与导出」中导出 JSON 文件 / 复制 JSON，或从 JSON 文件 / 粘贴文本导入恢复配置。

## 环境要求

- Obsidian `1.13.0` 及以上版本（`minAppVersion: 1.13.0`）。
- 同时支持桌面端与移动端（`isDesktopOnly: false`）。

## 联网与隐私说明

本插件仅在您明确配置并主动触发操作时才会发起网络请求：

1. **GitHub API（`https://api.github.com`）**：用于验证仓库权限、识别 Astro 配置文件、扫描与下载远程文章及附件，以及提交发布的文章与附件。
2. **OpenAI 兼容接口（可选，由用户自定义地址）**：仅在设置页手动点击「获取模型列表」或在发布弹窗触发 AI 生成 Frontmatter 时调用。

所有配置与凭证（GitHub Token、可选 AI API Key）均保存在 Obsidian 本地插件数据（`data.json`）中，不会发送到您所配置接口之外的任何第三方服务器。

## 安装方式

### 手动安装
1. 前往 [GitHub Releases](https://github.com/ppixiu/astro-github-publisher/releases) 下载最新版本的 `main.js`、`manifest.json` 和 `styles.css`。
2. 将上述 3 个文件复制到 `<你的库目录>/.obsidian/plugins/astro-github-publisher/`。
3. 在 Obsidian **设置 → 第三方插件** 中启用 **Astro GitHub Publisher**。

### 从源码构建
```bash
npm install
npm test
npm run build
```
