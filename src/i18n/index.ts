import type {
  AutoFillSourceType,
  FieldFillSource,
  LanguageSetting,
  ResolvedLocale,
} from "../types";

export interface LocaleStrings {
  // Plugin commands & menus
  ribbonPublish: string;
  commandPublishNote: string;
  commandRefreshConfig: string;
  fileMenuPublish: string;
  noticeOpenMarkdownFirst: string;
  noticeConfigureGitHubFirst: string;
  noticeConfigRefreshed: (count: number) => string;
  noticeRefreshFailed: (msg: string) => string;

  // Settings headings
  settingsTitle: string;
  sectionGeneralHeading: string;
  sectionGitHubHeading: string;
  sectionAstroHeading: string;
  sectionRulesHeading: string;
  sectionAIHeading: string;
  sectionPublishHeading: string;

  // Language setting
  languageName: string;
  languageDesc: string;
  languageOptions: Record<LanguageSetting, string>;

  // GitHub settings
  tokenName: string;
  tokenDesc: string;
  tokenPlaceholder: string;
  ownerName: string;
  ownerDesc: string;
  repoName: string;
  repoDesc: string;
  branchName: string;
  branchDesc: string;
  connTestName: string;
  connTestDesc: string;
  btnTestConnection: string;
  btnTesting: string;
  btnDetectConfig: string;
  btnDetecting: string;
  noticeConnSuccess: (fullName: string, defaultBranch: string, canPush: boolean) => string;
  noticeConnFailed: (msg: string) => string;
  noticeDetectSuccess: (count: number) => string;
  noticeDetectFailed: (msg: string) => string;

  // Astro collections & schema
  repoStatusItemName: string;
  repoNotDetectedYet: string;
  repoStatusLine: (isAstro: boolean, configPath?: string) => string;
  repoWarningsPrefix: string;
  defaultCollectionName: string;
  defaultCollectionDesc: string;
  collectionDetailsItemName: string;
  collectionDetailsItemDesc: string;
  dirOverrideName: string;
  dirOverrideDesc: (dir: string, loaderType: string) => string;
  schemaFieldsHeading: (count: number) => string;
  noSchemaFieldsDesc: string;
  schemaTableHeaders: [string, string, string, string, string, string];
  requiredYes: string;
  requiredNo: string;
  schemaDescPlaceholderDefault: string;
  schemaDescPlaceholderFromZod: (desc: string) => string;
  btnAddAutoRule: string;
  noticeRuleAdded: (fieldName: string) => string;

  // Auto-fill rules
  rulesItemName: string;
  rulesItemDesc: string;
  rulesSectionIntro: string;
  ruleScopeTitle: string;
  ruleAllCollections: string;
  ruleTargetPlaceholder: string;
  ruleSourceTitle: string;
  ruleOverwriteTitle: string;
  ruleOverwriteLabel: string;
  ruleEnabledLabel: string;
  btnDeleteRule: string;
  btnAddRule: string;
  btnResetRules: string;
  sourceTypeLabels: Record<AutoFillSourceType, string>;
  sourceValuePlaceholders: Record<AutoFillSourceType, string>;

  // AI settings
  aiBaseUrlName: string;
  aiBaseUrlDesc: string;
  aiApiKeyName: string;
  aiApiKeyDesc: string;
  aiModelName: string;
  aiModelDesc: string;
  aiModelSelectPlaceholder: string;
  aiModelInputPlaceholder: string;
  btnFetchModels: string;
  btnFetchingModels: string;
  noticeModelsFetched: (count: number) => string;
  aiReasoningName: string;
  aiReasoningDesc: string;
  aiReasoningOptions: Record<"none" | "low" | "medium" | "high", string>;

  // Publish options
  preserveExtraName: string;
  preserveExtraDesc: string;
  cleanupStaleName: string;
  cleanupStaleDesc: string;
  slugModeName: string;
  slugModeDesc: string;
  slugModeOptions: Record<"preserve" | "pinyin", string>;
  includeHashName: string;
  includeHashDesc: string;
  calloutModeName: string;
  calloutModeDesc: string;
  calloutModeOptions: Record<"blockquote" | "gfm-alert" | "keep", string>;
  commitTemplateName: string;
  commitTemplateDesc: string;

  // Publish modal
  modalTitle: (fileName: string) => string;
  modalDetectingConfig: string;
  modalDetectFailed: (msg: string) => string;
  modalNoCollections: string;
  modalTargetCollectionName: string;
  modalConfigFileDesc: (path?: string) => string;
  modalSlugName: string;
  modalSlugDesc: string;
  btnRegenerateSlug: string;
  modalTargetPath: (path: string) => string;
  modalInvalidSlug: string;
  modalCheckingRepo: string;
  modalRepoCheckError: (msg: string) => string;
  modalOverwriteBadge: string;
  modalCollisionWarning: string;
  modalNewPublishBadge: string;
  modalFrontmatterHeading: string;
  btnAIFillMissing: string;
  btnAIFillMissingTitle: string;
  btnAIFillAll: string;
  btnAIFillAllTitle: string;
  modalNoSchemaInModal: string;
  sourceBadgeLabels: Record<FieldFillSource, string>;
  modalSelectEmptyOption: string;
  modalArrayPlaceholder: string;
  modalInputPlaceholder: (fieldName: string) => string;
  modalAttachmentsHeading: (count: number) => string;
  modalNoAttachments: string;
  modalConversionWarnings: (warnings: string) => string;
  btnCancel: string;
  btnPublish: string;
  btnPublishing: string;
  noticeInvalidSlugPublish: string;
  noticeValidationFailed: (fieldName: string) => string;
  noticePublishSuccess: (isOverwrite: boolean, folderPath: string, attachmentCount: number) => string;
  noticePublishFailed: (msg: string) => string;
  noticeNoEmptyFieldsForAI: string;
  noticeAIGenerated: (count: number) => string;
  aiSourceDetail: (model: string) => string;
}

const ZH_STRINGS: LocaleStrings = {
  ribbonPublish: "发布到 Astro GitHub",
  commandPublishNote: "发布当前文章到 Astro GitHub",
  commandRefreshConfig: "识别 / 刷新 Astro 仓库配置",
  fileMenuPublish: "发布到 Astro GitHub",
  noticeOpenMarkdownFirst: "请先打开一篇 Markdown 笔记后再发布。",
  noticeConfigureGitHubFirst: "请先在插件设置中配置 GitHub Token、仓库所有者和仓库名称。",
  noticeConfigRefreshed: (count) => `Astro 配置刷新成功，共发现 ${count} 个集合。`,
  noticeRefreshFailed: (msg) => `刷新失败: ${msg}`,

  settingsTitle: "Astro GitHub Publisher 设置",
  sectionGeneralHeading: "0. 常规与界面语言",
  sectionGitHubHeading: "1. GitHub 仓库与凭证",
  sectionAstroHeading: "2. Astro 集合 (define) 与 Schema 字段配置",
  sectionRulesHeading: "3. Frontmatter 自动填充规则",
  sectionAIHeading: "4. AI 自动生成 Frontmatter (OpenAI 兼容)",
  sectionPublishHeading: "5. Markdown 转换与目录规则",

  languageName: "界面语言 (Language)",
  languageDesc: "切换插件设置页、发布弹窗及命令面板 (Ctrl+P) 的显示语言。",
  languageOptions: {
    auto: "跟随 Obsidian 语言",
    zh: "简体中文",
    en: "English",
  },

  tokenName: "GitHub Personal Access Token",
  tokenDesc: "需要仓库读写权限 (Contents: Read and write)。",
  tokenPlaceholder: "ghp_xxxxxxxxxxxx 或 github_pat_xxxx",
  ownerName: "仓库所有者 (Owner)",
  ownerDesc: "GitHub 用户名或组织名。",
  repoName: "仓库名称 (Repository)",
  repoDesc: "Astro 博客代码仓库名。",
  branchName: "目标分支 (Branch)",
  branchDesc: "发布文章提交的目标分支（留空默认使用仓库默认分支）。",
  connTestName: "连接测试与仓库检测",
  connTestDesc: "验证 GitHub 凭证并自动识别 Astro 内容集合配置。",
  btnTestConnection: "测试连接",
  btnTesting: "测试中...",
  btnDetectConfig: "自动识别 Astro 配置",
  btnDetecting: "识别中...",
  noticeConnSuccess: (fullName, defaultBranch, canPush) =>
    `连接成功: ${fullName} (默认分支: ${defaultBranch}${canPush ? "" : "，注意：无写入权限"})`,
  noticeConnFailed: (msg) => `连接失败: ${msg}`,
  noticeDetectSuccess: (count) => `识别完成: 发现 ${count} 个文章集合 (defineCollection)`,
  noticeDetectFailed: (msg) => `识别失败: ${msg}`,

  repoStatusItemName: "仓库识别状态",
  repoNotDetectedYet: "尚未识别仓库配置。请先填写上方 GitHub 凭证并点击「自动识别 Astro 配置」。",
  repoStatusLine: (isAstro, configPath) =>
    `Astro 仓库: ${isAstro ? "已确认" : "未检测到 astro.config"} | 配置文件: ${configPath ?? "未找到"}`,
  repoWarningsPrefix: "提示",
  defaultCollectionName: "默认文章集合 (define)",
  defaultCollectionDesc: "选择仓库中 defineCollection 定义的目标文章集合。",
  collectionDetailsItemName: "集合目录与 Schema 字段描述",
  collectionDetailsItemDesc: "覆盖目标目录并为字段自定义 AI 描述。",
  dirOverrideName: "识别目录 (可覆盖)",
  dirOverrideDesc: (dir, loaderType) => `自动识别目录: ${dir} (${loaderType})`,
  schemaFieldsHeading: (count) =>
    `识别到的 Frontmatter 字段 (${count} 个) —— 可自定义字段描述以指导 AI 生成`,
  noSchemaFieldsDesc: "该集合未解析到 Zod schema 字段，发布时可手动填写或自动保留现有 frontmatter。",
  schemaTableHeaders: ["字段名", "类型", "必填", "默认值", "字段描述 (供 AI 参考)", "操作"],
  requiredYes: "必填",
  requiredNo: "可选",
  schemaDescPlaceholderDefault: "输入字段说明 (如: 2-5个中文技术标签)",
  schemaDescPlaceholderFromZod: (desc) => `Schema: ${desc}`,
  btnAddAutoRule: "+ 自动规则",
  noticeRuleAdded: (fieldName) => `已为字段 "${fieldName}" 添加自动规则`,

  rulesItemName: "自动填充规则列表",
  rulesItemDesc: "支持为 id/slug 等字段配置拼音 URL Slug、字数/阅读时间、模板表达式等。",
  rulesSectionIntro:
    "当笔记原有 frontmatter 与目标字段不完全一致时，插件会先进行智能别名匹配，再按以下规则自动填充。支持为 id/slug 等字段配置拼音 URL Slug、字数/阅读时间、模板表达式等。",
  ruleScopeTitle: "适用集合",
  ruleAllCollections: "全部集合 (*)",
  ruleTargetPlaceholder: "目标字段 (如 id / pubDate)",
  ruleSourceTitle: "填充来源",
  ruleOverwriteTitle: "强制覆盖笔记已有 frontmatter 值",
  ruleOverwriteLabel: "覆盖",
  ruleEnabledLabel: "启用",
  btnDeleteRule: "删除",
  btnAddRule: "+ 新增规则",
  btnResetRules: "恢复默认规则",
  sourceTypeLabels: {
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
  },
  sourceValuePlaceholders: {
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
  },

  aiBaseUrlName: "API Base URL",
  aiBaseUrlDesc: "OpenAI 兼容接口地址，例如 https://api.openai.com/v1 或第三方兼容端点。",
  aiApiKeyName: "API Key",
  aiApiKeyDesc: "用于鉴权的 Bearer Key（本地无鉴权模型如 Ollama 可留空）。",
  aiModelName: "模型名称 (Model)",
  aiModelDesc: "点击「获取模型列表」自动拉取可用模型，也可直接在右侧手动输入模型 ID。",
  aiModelSelectPlaceholder: "-- 从已获取列表选择 --",
  aiModelInputPlaceholder: "如 gpt-4o-mini / deepseek-chat",
  btnFetchModels: "获取模型列表",
  btnFetchingModels: "获取中...",
  noticeModelsFetched: (count) => `已获取 ${count} 个模型`,
  aiReasoningName: "思考深度 (Reasoning Effort)",
  aiReasoningDesc: "适用于支持 reasoning_effort 参数的推理模型；选择「不启用」则不发送该参数。",
  aiReasoningOptions: {
    none: "不启用 (默认)",
    low: "低 (low)",
    medium: "中 (medium)",
    high: "高 (high)",
  },

  preserveExtraName: "保留未在 Schema 中声明的 Frontmatter 字段",
  preserveExtraDesc: "关闭时仅输出目标 Astro schema 识别的字段，避免校验报错。",
  cleanupStaleName: "覆盖更新时清理旧附件",
  cleanupStaleDesc: "重复发布覆盖文章目录时，自动移除该目录下不再引用的旧附件。",
  slugModeName: "目录与附件命名规则",
  slugModeDesc: "默认保留原标题中的文字（如中文、英文、数字），仅将空格和特殊字符转义为连字符 (-)。",
  slugModeOptions: {
    preserve: "保留原标题字符，仅转义特殊字符与空格 (默认)",
    pinyin: "中文转拼音 (纯 ASCII)",
  },
  includeHashName: "目录名固定附加短哈希",
  includeHashDesc:
    "默认仅在出现同目录名冲突或纯非字母标题时附加哈希；开启后所有文章目录都会附加确定性短哈希（同标题仍保持一致并覆盖更新）。",
  calloutModeName: "Obsidian Callout 转换方式",
  calloutModeDesc: "将 `> [!note]` 转换为 Astro 原生支持的 Markdown 格式。",
  calloutModeOptions: {
    blockquote: "标准引用块 (> **Note: 标题**)",
    "gfm-alert": "GFM Alert (> [!NOTE])",
    keep: "保持原样",
  },
  commitTemplateName: "Commit 提交信息模板",
  commitTemplateDesc: "支持变量: {{collection}}, {{slug}}, {{title}}",

  modalTitle: (fileName) => `发布到 Astro GitHub: ${fileName}`,
  modalDetectingConfig: "正在连接 GitHub 并自动识别 Astro 配置文件...",
  modalDetectFailed: (msg) =>
    `未能自动识别 Astro 配置: ${msg}。请先在插件设置中配置 GitHub 凭证。`,
  modalNoCollections: "未在仓库中找到任何 Astro defineCollection 配置，请检查仓库或设置。",
  modalTargetCollectionName: "目标文章集合 (define)",
  modalConfigFileDesc: (path) => `配置文件: ${path ?? "未知"}`,
  modalSlugName: "文章唯一目录名 (Slug)",
  modalSlugDesc:
    "默认保留原标题文字并转义空格与特殊字符为连字符 (-)，不含空格和特殊字符；同标题文章再次发布将覆盖更新。",
  btnRegenerateSlug: "按标题重新生成",
  modalTargetPath: (path) => `目标路径: ${path}`,
  modalInvalidSlug: "目录名格式无效：不能包含空格或特殊字符，仅允许字母/文字、数字与连字符 (-)。",
  modalCheckingRepo: "正在检查仓库中是否已存在同标题文章...",
  modalRepoCheckError: (msg) => `仓库状态检查失败: ${msg}`,
  modalOverwriteBadge: "覆盖更新: 检测到同标题文章目录已存在，本次发布将覆盖更新。",
  modalCollisionWarning: "注意: 仓库中已存在同名目录且标题不同，建议点击「按标题重新生成」自动去重。",
  modalNewPublishBadge: "新建发布: 将创建新的唯一文章目录。",
  modalFrontmatterHeading: "Frontmatter 字段",
  btnAIFillMissing: "✨ AI 补全空字段",
  btnAIFillMissingTitle: "仅对当前缺失或为空的字段使用 AI 生成",
  btnAIFillAll: "✨ AI 生成全部",
  btnAIFillAllTitle: "根据文章内容和字段描述重新生成全部可写字段",
  modalNoSchemaInModal: "目标集合未定义 Schema 字段，您可以直接发布或添加自定义字段。",
  sourceBadgeLabels: {
    rule: "自动规则",
    "frontmatter-exact": "原字段匹配",
    "frontmatter-alias": "智能别名匹配",
    "smart-inference": "智能推断",
    "schema-default": "Schema 默认",
    ai: "AI 生成",
    manual: "手动填写",
    missing: "待填写",
  },
  modalSelectEmptyOption: "-- 未选择 --",
  modalArrayPlaceholder: "逗号分隔，如: astro, obsidian",
  modalInputPlaceholder: (fieldName) => `输入 ${fieldName}`,
  modalAttachmentsHeading: (count) => `本地附件与内容检查 (${count} 个附件)`,
  modalNoAttachments: "未检测到需要打包上传的本地附件。",
  modalConversionWarnings: (warnings) => `转换提示: ${warnings}`,
  btnCancel: "取消",
  btnPublish: "发布到 GitHub",
  btnPublishing: "正在发布...",
  noticeInvalidSlugPublish: "文章目录名无效：不能包含空格或特殊字符，仅允许字母/文字、数字和连字符 (-)。",
  noticeValidationFailed: (fieldName) => `字段 ${fieldName} 校验失败`,
  noticePublishSuccess: (isOverwrite, folderPath, attachmentCount) =>
    `${isOverwrite ? "覆盖更新" : "发布"}成功: ${folderPath}/index.md (附件 ${attachmentCount} 个)`,
  noticePublishFailed: (msg) => `发布失败: ${msg}`,
  noticeNoEmptyFieldsForAI: "当前没有需要 AI 补全的空字段。",
  noticeAIGenerated: (count) => `AI 已生成并更新 ${count} 个字段。`,
  aiSourceDetail: (model) => `AI 生成 (${model})`,
};

const EN_STRINGS: LocaleStrings = {
  ribbonPublish: "Publish to Astro GitHub",
  commandPublishNote: "Publish current note to Astro GitHub",
  commandRefreshConfig: "Detect / refresh Astro repository config",
  fileMenuPublish: "Publish to Astro GitHub",
  noticeOpenMarkdownFirst: "Please open a Markdown note before publishing.",
  noticeConfigureGitHubFirst: "Please configure GitHub Token, owner, and repository in plugin settings first.",
  noticeConfigRefreshed: (count) => `Astro config refreshed: found ${count} collection(s).`,
  noticeRefreshFailed: (msg) => `Refresh failed: ${msg}`,

  settingsTitle: "Astro GitHub Publisher Settings",
  sectionGeneralHeading: "0. General & Language",
  sectionGitHubHeading: "1. GitHub Repository & Credentials",
  sectionAstroHeading: "2. Astro Collections (define) & Schema",
  sectionRulesHeading: "3. Frontmatter Auto-Fill Rules",
  sectionAIHeading: "4. AI Frontmatter Generation (OpenAI-Compatible)",
  sectionPublishHeading: "5. Markdown Conversion & Directory Rules",

  languageName: "Interface Language",
  languageDesc: "Switch UI language for settings, publish modal, and Command Palette (Ctrl+P) commands.",
  languageOptions: {
    auto: "Follow Obsidian language",
    zh: "简体中文",
    en: "English",
  },

  tokenName: "GitHub Personal Access Token",
  tokenDesc: "Requires repository read & write access (Contents: Read and write).",
  tokenPlaceholder: "ghp_xxxxxxxxxxxx or github_pat_xxxx",
  ownerName: "Repository Owner",
  ownerDesc: "GitHub username or organization name.",
  repoName: "Repository Name",
  repoDesc: "Target Astro blog repository name.",
  branchName: "Target Branch",
  branchDesc: "Branch to commit published articles to (leave blank to use default branch).",
  connTestName: "Connection Test & Detection",
  connTestDesc: "Verify GitHub credentials and auto-detect Astro content collections.",
  btnTestConnection: "Test Connection",
  btnTesting: "Testing...",
  btnDetectConfig: "Detect Astro Config",
  btnDetecting: "Detecting...",
  noticeConnSuccess: (fullName, defaultBranch, canPush) =>
    `Connected: ${fullName} (default branch: ${defaultBranch}${canPush ? "" : ", warning: no push permission"})`,
  noticeConnFailed: (msg) => `Connection failed: ${msg}`,
  noticeDetectSuccess: (count) => `Detection complete: found ${count} collection(s).`,
  noticeDetectFailed: (msg) => `Detection failed: ${msg}`,

  repoStatusItemName: "Repository Detection Status",
  repoNotDetectedYet: "No repository config detected yet. Enter GitHub credentials above and click \"Detect Astro Config\".",
  repoStatusLine: (isAstro, configPath) =>
    `Astro repo: ${isAstro ? "Confirmed" : "astro.config not found"} | Config file: ${configPath ?? "Not found"}`,
  repoWarningsPrefix: "Warnings",
  defaultCollectionName: "Default Collection (define)",
  defaultCollectionDesc: "Select the target collection defined via defineCollection in the repository.",
  collectionDetailsItemName: "Directory & Schema Field Descriptions",
  collectionDetailsItemDesc: "Override target directory and customize field descriptions for AI.",
  dirOverrideName: "Detected Directory (Optional Override)",
  dirOverrideDesc: (dir, loaderType) => `Detected directory: ${dir} (${loaderType})`,
  schemaFieldsHeading: (count) =>
    `Detected Frontmatter Fields (${count}) — customize descriptions to guide AI generation`,
  noSchemaFieldsDesc: "No Zod schema fields parsed for this collection. You can fill fields manually or preserve existing frontmatter.",
  schemaTableHeaders: ["Field", "Type", "Required", "Default", "Description (for AI)", "Action"],
  requiredYes: "Required",
  requiredNo: "Optional",
  schemaDescPlaceholderDefault: "Describe field (e.g. 2-5 concise technical tags)",
  schemaDescPlaceholderFromZod: (desc) => `Schema: ${desc}`,
  btnAddAutoRule: "+ Auto Rule",
  noticeRuleAdded: (fieldName) => `Added auto-fill rule for "${fieldName}"`,

  rulesItemName: "Auto-Fill Rules List",
  rulesItemDesc: "Configure rules for fields like id/slug (pinyin URL slug, word count, reading time, templates, etc.).",
  rulesSectionIntro:
    "When note frontmatter differs from target fields, smart alias matching runs first, followed by these rules. Supports pinyin URL slugs for id/slug, word count, reading time, and template expressions.",
  ruleScopeTitle: "Target Collection",
  ruleAllCollections: "All collections (*)",
  ruleTargetPlaceholder: "Target field (e.g. id / pubDate)",
  ruleSourceTitle: "Fill Source",
  ruleOverwriteTitle: "Overwrite existing frontmatter value",
  ruleOverwriteLabel: "Overwrite",
  ruleEnabledLabel: "Enabled",
  btnDeleteRule: "Delete",
  btnAddRule: "+ Add Rule",
  btnResetRules: "Reset Defaults",
  sourceTypeLabels: {
    frontmatter: "Frontmatter Key Mapping",
    noteTitle: "Article Title (Title / H1 / Filename)",
    fileName: "Note Filename",
    folderName: "Parent Folder Name",
    pinyinSlug: "Title to Pinyin URL Slug",
    titleSlug: "Title to URL Slug (Preserve Chars)",
    shortHash: "Deterministic Short Hash ID",
    currentDate: "Current Publish Date",
    fileCreatedDate: "File Created Date",
    fileModifiedDate: "File Modified Date",
    excerpt: "First Paragraph Excerpt",
    firstImage: "First Image in Note",
    inlineTags: "Extract Inline #tags",
    wordCount: "Body Word Count",
    readingTime: "Estimated Reading Minutes",
    static: "Static Value",
    template: "Template Expression ({{...}})",
  },
  sourceValuePlaceholders: {
    frontmatter: "Source key(s), comma-separated (e.g. date,created)",
    noteTitle: "No parameter required",
    fileName: "No parameter required",
    folderName: "Fallback if in vault root (optional)",
    pinyinSlug: "Optional: hash or max length e.g. 60",
    titleSlug: "Optional: hash or max length e.g. 60",
    shortHash: "Optional: path (by path) or blank (by title)",
    currentDate: "Date format (e.g. YYYY-MM-DD or ISO)",
    fileCreatedDate: "Date format (e.g. YYYY-MM-DD)",
    fileModifiedDate: "Date format (e.g. YYYY-MM-DD)",
    excerpt: "Max characters (default 160)",
    firstImage: "No parameter required",
    inlineTags: "No parameter required",
    wordCount: "No parameter required",
    readingTime: "Words per minute (default 300)",
    static: "Static value (e.g. false / Author)",
    template: "e.g. {{date:YYYY}}-{{pinyinSlug}}",
  },

  aiBaseUrlName: "API Base URL",
  aiBaseUrlDesc: "OpenAI-compatible endpoint URL, e.g. https://api.openai.com/v1.",
  aiApiKeyName: "API Key",
  aiApiKeyDesc: "Bearer API key (leave blank for local unauthenticated endpoints like Ollama).",
  aiModelName: "Model",
  aiModelDesc: "Click \"Fetch Models\" to load available models, or type a model ID manually.",
  aiModelSelectPlaceholder: "-- Select from fetched models --",
  aiModelInputPlaceholder: "e.g. gpt-4o-mini / deepseek-chat",
  btnFetchModels: "Fetch Models",
  btnFetchingModels: "Fetching...",
  noticeModelsFetched: (count) => `Fetched ${count} model(s).`,
  aiReasoningName: "Reasoning Effort",
  aiReasoningDesc: "For reasoning models supporting reasoning_effort; choose \"Disabled\" to omit this parameter.",
  aiReasoningOptions: {
    none: "Disabled (Default)",
    low: "Low (low)",
    medium: "Medium (medium)",
    high: "High (high)",
  },

  preserveExtraName: "Preserve Unmapped Frontmatter Fields",
  preserveExtraDesc: "When disabled, only fields declared in the target Astro schema are output.",
  cleanupStaleName: "Clean Up Stale Attachments on Overwrite",
  cleanupStaleDesc: "Remove unreferenced attachments in the article directory when overwriting an existing post.",
  slugModeName: "Directory & Attachment Naming Mode",
  slugModeDesc: "By default preserves original characters (including CJK) and replaces spaces/special chars with hyphens (-).",
  slugModeOptions: {
    preserve: "Preserve title characters, escape spaces & special chars (Default)",
    pinyin: "Convert Chinese to Pinyin (ASCII only)",
  },
  includeHashName: "Always Append Short Hash to Directory",
  includeHashDesc: "By default a short hash is appended only on collisions or symbol-only titles; when enabled, all article folders include a deterministic hash.",
  calloutModeName: "Obsidian Callout Conversion",
  calloutModeDesc: "Convert `> [!note]` callouts to standard Astro-compatible Markdown.",
  calloutModeOptions: {
    blockquote: "Standard Blockquote (> **Note: Title**)",
    "gfm-alert": "GFM Alert (> [!NOTE])",
    keep: "Keep as-is",
  },
  commitTemplateName: "Commit Message Template",
  commitTemplateDesc: "Supported variables: {{collection}}, {{slug}}, {{title}}",

  modalTitle: (fileName) => `Publish to Astro GitHub: ${fileName}`,
  modalDetectingConfig: "Connecting to GitHub and detecting Astro config...",
  modalDetectFailed: (msg) =>
    `Failed to auto-detect Astro config: ${msg}. Please configure GitHub credentials in plugin settings first.`,
  modalNoCollections: "No Astro defineCollection entries found in the repository. Please check your repo or settings.",
  modalTargetCollectionName: "Target Collection (define)",
  modalConfigFileDesc: (path) => `Config file: ${path ?? "Unknown"}`,
  modalSlugName: "Unique Article Directory (Slug)",
  modalSlugDesc:
    "Preserves title characters and escapes spaces/special characters to hyphens (-). Re-publishing with the same title overwrites the directory.",
  btnRegenerateSlug: "Regenerate from Title",
  modalTargetPath: (path) => `Target path: ${path}`,
  modalInvalidSlug: "Invalid directory name: no spaces or special characters allowed (letters, numbers, and hyphens only).",
  modalCheckingRepo: "Checking repository for existing article with the same title...",
  modalRepoCheckError: (msg) => `Repository check failed: ${msg}`,
  modalOverwriteBadge: "Overwrite Update: Found existing directory with the same title; this publish will overwrite it.",
  modalCollisionWarning: "Warning: Directory exists with a different title. Click \"Regenerate from Title\" to disambiguate.",
  modalNewPublishBadge: "New Publish: A new unique article directory will be created.",
  modalFrontmatterHeading: "Frontmatter Fields",
  btnAIFillMissing: "✨ AI Fill Empty",
  btnAIFillMissingTitle: "Generate values with AI only for missing or empty fields",
  btnAIFillAll: "✨ AI Generate All",
  btnAIFillAllTitle: "Regenerate all writable fields with AI based on note content and field descriptions",
  modalNoSchemaInModal: "Target collection has no defined schema fields. You can publish directly.",
  sourceBadgeLabels: {
    rule: "Auto Rule",
    "frontmatter-exact": "Exact Match",
    "frontmatter-alias": "Smart Alias",
    "smart-inference": "Inferred",
    "schema-default": "Schema Default",
    ai: "AI Generated",
    manual: "Manual",
    missing: "Missing",
  },
  modalSelectEmptyOption: "-- Select --",
  modalArrayPlaceholder: "Comma-separated, e.g. astro, obsidian",
  modalInputPlaceholder: (fieldName) => `Enter ${fieldName}`,
  modalAttachmentsHeading: (count) => `Local Attachments & Content Check (${count} file(s))`,
  modalNoAttachments: "No local attachments detected for upload.",
  modalConversionWarnings: (warnings) => `Conversion warnings: ${warnings}`,
  btnCancel: "Cancel",
  btnPublish: "Publish to GitHub",
  btnPublishing: "Publishing...",
  noticeInvalidSlugPublish: "Invalid article directory name: no spaces or special characters allowed.",
  noticeValidationFailed: (fieldName) => `Validation failed for field "${fieldName}"`,
  noticePublishSuccess: (isOverwrite, folderPath, attachmentCount) =>
    `${isOverwrite ? "Updated" : "Published"} successfully: ${folderPath}/index.md (${attachmentCount} attachment(s))`,
  noticePublishFailed: (msg) => `Publish failed: ${msg}`,
  noticeNoEmptyFieldsForAI: "No empty fields need AI generation.",
  noticeAIGenerated: (count) => `AI generated and updated ${count} field(s).`,
  aiSourceDetail: (model) => `AI generated (${model})`,
};

export function resolveLocale(
  setting: LanguageSetting,
  appLanguage = "en"
): ResolvedLocale {
  if (setting === "zh" || setting === "en") {
    return setting;
  }
  return appLanguage.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getLocaleStrings(
  setting: LanguageSetting,
  appLanguage = "en"
): LocaleStrings {
  return resolveLocale(setting, appLanguage) === "zh" ? ZH_STRINGS : EN_STRINGS;
}
