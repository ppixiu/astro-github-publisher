# Astro GitHub Publisher

Publish notes and local attachments directly to an Astro GitHub repository with automatic Content Collection schema detection, smart frontmatter mapping, and optional OpenAI-compatible AI generation.

将当前 Obsidian 笔记及本地附件一键发布到 Astro GitHub 仓库的插件，支持自动识别仓库集合配置、智能 Frontmatter 对齐与规则填充、AI 辅助生成以及同标题覆盖更新。

## Features / 核心功能

- **GitHub Integration & Atomic Commits**: Uses GitHub REST & Git Data APIs to bundle `index.md` and all referenced local attachments into a single atomic commit.
- **Automatic Astro Config Detection**: Automatically scans `astro.config.*` and `src/content.config.*` / `src/content/config.*` (including cross-file imported schemas and `tsconfig.json` path aliases), extracts `defineCollection` directories and Zod `schema` fields.
- **Smart Frontmatter Mapping & Auto-Fill Rules**: Matches existing frontmatter keys and common aliases, infers defaults (title, excerpt, dates, inline `#tags`, first image), and supports configurable rules (`pinyinSlug`, `titleSlug`, `shortHash`, `folderName`, `wordCount`, `readingTime`, `template`, etc.).
- **Optional OpenAI-Compatible AI Generation**: Configure any OpenAI-compatible Base URL & API Key, fetch available models, configure reasoning effort (`low` / `medium` / `high`), customize per-field descriptions, and manually trigger AI frontmatter generation inside the Publish modal.
- **Clean Unique Directories & Overwrite Updates**: Each article is placed in `<collectionDir>/<unique-slug>/index.md` with spaces and special characters escaped. Re-publishing a post with the same title overwrites the existing directory cleanly and removes stale attachments.
- **Astro-Compatible Markdown Conversion**: Resolves `![[...]]` and local `![](...)` attachments to relative `./filename.ext`, strips `%%comments%%` and `^block-ids`, converts `==highlights==` and `> [!callout]` blocks, and preserves code blocks intact.

## Network & Privacy Disclosure / 联网与隐私说明

This plugin makes network requests only when explicitly configured and triggered by the user:
1. **GitHub API (`https://api.github.com`)**: Used to test repository access, read Astro configuration files, inspect existing article titles, and commit published notes/attachments using your configured GitHub Personal Access Token.
2. **OpenAI-Compatible API (User-Configured URL, Optional)**: Only called when you manually click "获取模型列表" (Fetch Models) in Settings or trigger AI frontmatter generation in the Publish modal.

All credentials (GitHub Token and optional AI API Key) are stored locally in Obsidian's plugin data (`data.json`) and are never sent to any third-party server other than the endpoints you configure.

## Installation / 安装方式

### Manual Installation / 手动安装
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/ppixiu/astro-github-publisher/releases).
2. Copy them into `<your-vault>/.obsidian/plugins/astro-github-publisher/`.
3. Enable **Astro GitHub Publisher** in Obsidian **Settings → Community plugins**.

### Build from Source / 从源码构建
```bash
npm install
npm test
npm run build
```
