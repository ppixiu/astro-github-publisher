# Astro GitHub Publisher (Obsidian Plugin)

将当前 Obsidian 笔记及本地附件一键发布到 Astro GitHub 仓库的 Obsidian 插件。

## 核心功能

1. **GitHub 凭证配置与连接检测**
   - 在插件设置中配置 GitHub Personal Access Token（需仓库 Contents 读写权限）、Owner、Repository、目标分支。
   - 支持一键测试仓库连接与写入权限。

2. **自动识别 Astro 仓库配置 (`defineCollection`)**
   - 自动检测 `astro.config.*` 与 `src/content.config.*`（Astro 5）或 `src/content/config.*`（Astro 4）。
   - 解析所有 `defineCollection(...)` 定义、自动识别目标目录（`glob({ base })` 或 `src/content/<name>`），并提取 Zod `schema` 字段（类型、必填项、默认值、枚举、图片 `image()` 等）。
   - 支持用户切换选择目标文章 `define` 集合及自定义目录覆盖。

3. **Frontmatter 智能匹配与自动填充规则**
   - **智能判断**：根据笔记已有 frontmatter（支持精确匹配与常见别名匹配，如 `date` → `pubDate`、`summary` → `description`、`cover` → `heroImage`）、笔记标题/首段摘要/首张图片/行内标签等进行自动推断与类型转换校验。
   - **自动填充规则**：可在设置中配置全局或按集合生效的规则（来自 Frontmatter 字段、标题、创建/修改/当前日期、首段摘要、首张图片、固定值或 `{{...}}` 模板）。
   - **手动填写与确认**：发布弹窗中展示每个字段的来源标记，支持手动修改或补全必填项。

4. **唯一无特殊字符目录 & 附件打包 & 覆盖更新**
   - 每篇文章在目标集合目录下生成一个不含空格和特殊字符的唯一目录（默认保留原标题中的文字并把空格和特殊字符转义为 `-`，也支持在设置中切换为拼音模式），文章以 `index.md` 存放在该目录下。
   - 自动提取正文和 frontmatter 图片字段中引用的本地附件（`![[...]]`、`![...](...)`），对附件文件名同样做无空格/特殊字符清洗并重写为相对路径 `./xxx.ext` 后一并原子提交。
   - 仅输出 Astro 原生支持的 Markdown（移除 `%%注释%%`、`^block-id`，转换 `==高亮==`、`> [!callout]`、`[[wikilink]]`，同时完整保留代码块内容）。
   - **重复发布覆盖更新**：当检测到目标集合下已存在同标题文章目录时，再次发布将覆盖更新该目录（并可自动清理不再引用的旧附件）。

## 安装与构建

```bash
npm install
npm run build
npm test
```

将以下文件复制到你的 Obsidian 仓库 `.obsidian/plugins/obs-astro-pub-github/` 目录中并启用插件：
- `manifest.json`
- `main.js`
- `styles.css`
