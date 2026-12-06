# AGENT.md

本文件总结 `astro-github-publisher` 在开发、构建发布与 Obsidian 官方社区插件自动化审核中的关键规范与踩坑经验，供后续 AI Agent 或开发者直接遵循。

## 一、项目结构与构建发布规范

- **核心模块**：
  - `src/main.ts`：插件生命周期、Ribbon 图标、命令面板注册、文件/目录右键菜单。
  - `src/github/client.ts`：基于 Obsidian `requestUrl` 封装 GitHub REST & Git Data API（配置探测、文章扫描、原子提交）。
  - `src/frontmatter/smart-mapper.ts`：Frontmatter 远程优先匹配、别名匹配、自动规则与智能推断。
  - `src/markdown/`：`astro-converter.ts`（发布转换与附件打包）与 `remote-importer.ts`（远程文章与附件导入本地 Vault）。
  - `src/settings-backup.ts`：配置导出/导入、Schema 校验与脱敏合并。
  - `src/ui/`：`settings-tab.ts`、`publish-modal.ts`、`remote-articles-modal.ts`、`import-config-modal.ts`。
  - `src/i18n/index.ts`：中英文双语文案（键名需保持完全一致，见 `tests/i18n.test.ts`）。
- **构建与测试**：
  - 每次改动后必须同时执行 `npm run build`（`tsc -noEmit && node esbuild.config.mjs production`）和 `npm test`（`vitest run`）。
  - 发布流程由 `.github/workflows/release.yml` 监听无 `v` 前缀的语义化标签（如 `1.1.0`）触发，自动生成 `main.js` 制品证明（Attestation）并上传 `main.js`、`manifest.json`、`styles.css`。
  - 发版前同步更新 `manifest.json`、`versions.json`、`package.json`、`package-lock.json` 中的版本号。

## 二、Obsidian 插件审核规范与避坑清单

1. **禁止 CSS `!important`**：
   - 审核会直接报 `Avoid !important — override styles by increasing selector specificity or using CSS variables instead`。
   - 需要覆盖 `.setting-item` 等内置样式时，使用更高优先级选择器（例如 `.setting-item.astro-pub-full-row, .vertical-tab-content .setting-item.astro-pub-full-row`）。
2. **优先使用 Obsidian `createEl`（`obsidianmd/prefer-create-el`）**：
   - 禁止使用 `document.createElement(...)`，包括隐藏的文件选择 `<input type="file">` 或导出下载 `<a>`。
   - 统一使用 `containerEl.createEl(...)`，配合 `styles.css` 中的 `.astro-pub-hidden-control { display: none; }` 隐藏临时元素，并在触发或 `cancel` 后及时 `.remove()`。
3. **禁止直接操作 `vault.adapter`**：
   - 读写和判断本地笔记/附件必须使用高层 `Vault` API：`vault.getAbstractFileByPath()` + `instanceof TFile` 配合 `vault.create()`、`vault.createBinary()`、`vault.modify()`、`vault.modifyBinary()`、`vault.createFolder()`。
4. **严格杜绝 TypeScript `any` 与不安全赋值（`@typescript-eslint/no-unsafe-assignment`）**：
   - `JSON.parse(...)` 返回 `any`，必须显式断言 `JSON.parse(raw) as unknown`，禁止直接做 `JSON.parse(JSON.stringify(...))` 深拷贝（优先使用显式类型安全的克隆函数）。
   - `Array.isArray(x)` 在默认 TS 类型定义中会把 `unknown` 收窄为 `any[]`，导致 `const item = x[i]` 触发不安全赋值警告；应使用自定义类型守卫 `function isUnknownArray(val: unknown): val is unknown[] { return Array.isArray(val); }`。
5. **正则转义检查（`no-useless-escape`）**：
   - 字符类 `[...]` 内部的 `[` 无需转义为 `\[`（例如应写 `/[\\/:*?"<>|#^[\]]+/g`），`]` 需转义为 `\]`。
6. **英文 UI 文案遵循 Sentence case（`obsidianmd/ui/sentence-case`）**：
   - `EN_STRINGS` 中的设置分组标题、设置项名称、按钮文字、Modal 标题和提示语仅首字母及专有名词（如 `Astro`、`GitHub`、`Obsidian`、`JSON`、`API`、`AI`、`URL`）大写，避免 Title Case。
7. **其他平台与原生 API 规范**：
   - 网络请求统一使用 Obsidian `requestUrl`（禁止 `fetch` 或引入 Node 内置模块），保持 `manifest.json` 的 `isDesktopOnly: false` 移动端兼容。
   - Modal 标题统一使用 `this.setTitle(...)`，悬浮提示统一使用 `setTooltip(...)`，避免直接访问全局 `window` / `document`（优先用 `this.containerEl.win` / `this.containerEl.doc`）。
   - 尽量避免不必要的全库文件遍历（如 `vault.getAllLoadedFiles`）和剪贴板访问，若业务需要应在 `README.md` 明确说明行为用途。
