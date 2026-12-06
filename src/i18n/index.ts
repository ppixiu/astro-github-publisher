import type {
  AutoFillSourceType,
  FieldFillSource,
  LanguageSetting,
  ResolvedLocale,
} from "../types";

export interface LocaleStrings {
  // Plugin commands & menus
  ribbonPublish: string;
  ribbonBrowseRemote: string;
  commandPublishNote: string;
  commandRefreshConfig: string;
  commandBrowseRemote: string;
  fileMenuPublish: string;
  folderMenuImportRemote: string;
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
  sectionBackupHeading: string;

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
  remoteSettingsItemName: string;
  remoteSettingsItemDesc: string;
  btnBrowseRemoteArticles: string;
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
  preferRemoteFrontmatterName: string;
  preferRemoteFrontmatterDesc: string;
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
  modalPreferRemoteFrontmatterToggle: (path: string) => string;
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

  // Remote articles browser & importer
  remoteModalTitle: string;
  remoteCollectionName: string;
  remoteCollectionDesc: string;
  remoteTargetDirName: string;
  remoteTargetDirDesc: string;
  btnScanRemote: string;
  remoteEmptyDirWarn: string;
  remoteScanning: (dir: string) => string;
  remoteFoundCount: (count: number, dir: string) => string;
  remoteNoneFound: (dir: string) => string;
  remoteScanFailed: (msg: string) => string;
  remoteSearchPlaceholder: string;
  btnSelectAll: string;
  btnDeselectAll: string;
  remoteFilterEmpty: string;
  remoteLocalLinkedBadge: string;
  remoteMetaDate: string;
  remoteMetaTags: string;
  btnInspectArticle: string;
  btnImportOne: string;
  btnBackToList: string;
  btnOpenOnGitHub: string;
  btnImportThisArticle: string;
  remoteDetailSlug: string;
  remoteDetailPath: string;
  remoteDetailFormat: string;
  remoteDetailPubDate: string;
  remoteDetailUpdatedDate: string;
  remoteDetailDraft: string;
  remoteDetailTags: string;
  remoteDetailDescription: string;
  remoteDetailWordCount: string;
  remoteDetailLocalNote: string;
  remoteDetailAttachmentsHeading: string;
  remoteLoadingAttachments: string;
  remoteNoAttachments: string;
  remoteDetailFrontmatterHeading: string;
  remoteDetailBodyPreviewHeading: string;
  remoteImportHeading: string;
  remoteLocalDirName: string;
  remoteLocalDirDesc: string;
  remoteIncludeAttachmentsName: string;
  remoteIncludeAttachmentsDesc: string;
  remoteSubfolderName: string;
  remoteSubfolderDesc: string;
  remoteOverwriteLocalName: string;
  remoteOverwriteLocalDesc: string;
  btnClose: string;
  btnImportSelected: (count: number) => string;
  btnImporting: string;
  noticeRemoteImportSummary: (
    imported: number,
    skipped: number,
    attachments: number,
    failed: number
  ) => string;

  // Config export / import
  exportIncludeSecretsName: string;
  exportIncludeSecretsDesc: string;
  exportIncludeHistoryName: string;
  exportIncludeHistoryDesc: string;
  exportConfigName: string;
  exportConfigDesc: string;
  btnExportConfigFile: string;
  btnCopyConfigJson: string;
  importConfigName: string;
  importConfigDesc: string;
  btnImportConfigFile: string;
  btnImportConfigText: string;
  importModalTitle: string;
  importModalDesc: string;
  importModalPlaceholder: string;
  btnConfirmImport: string;
  noticeExportConfigSuccess: (fileName: string) => string;
  noticeCopyConfigSuccess: string;
  noticeCopyConfigFailed: (msg: string) => string;
  noticeImportEmptyText: string;
  noticeImportConfigSuccess: (
    rulesCount: number,
    overridesCount: number,
    importedSecrets: boolean
  ) => string;
  noticeImportConfigFailed: (msg: string) => string;
}

const ZH_STRINGS: LocaleStrings = {
  ribbonPublish: "发布到 Astro GitHub",
  ribbonBrowseRemote: "检测 / 导入 Astro 仓库已发布文章",
  commandPublishNote: "发布当前文章到 Astro GitHub",
  commandRefreshConfig: "识别 / 刷新 Astro 仓库配置",
  commandBrowseRemote: "检测 / 导入 Astro 仓库已发布文章",
  fileMenuPublish: "发布到 Astro GitHub",
  folderMenuImportRemote: "导入 Astro 仓库文章到此目录",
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
  sectionBackupHeading: "6. 配置导入与导出",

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
  remoteSettingsItemName: "远程仓库已发布文章检测与导入",
  remoteSettingsItemDesc: "扫描目标目录已发布文章，查看文章基本信息并下载导入到本地 Obsidian。",
  btnBrowseRemoteArticles: "检测 / 导入远程文章",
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

  preferRemoteFrontmatterName: "更新已有文章时优先使用远程仓库 Frontmatter",
  preferRemoteFrontmatterDesc: "发布时若检测到远程仓库已存在同名文章，优先沿用远程仓库的 Frontmatter 字段值，仅缺失字段从本地填充。",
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
  modalPreferRemoteFrontmatterToggle: (path) =>
    `已检测到远程文章 (${path})，优先使用远程仓库 Frontmatter`,
  modalFrontmatterHeading: "Frontmatter 字段",
  btnAIFillMissing: "✨ AI 补全空字段",
  btnAIFillMissingTitle: "仅对当前缺失或为空的字段使用 AI 生成",
  btnAIFillAll: "✨ AI 生成全部",
  btnAIFillAllTitle: "根据文章内容和字段描述重新生成全部可写字段",
  modalNoSchemaInModal: "目标集合未定义 Schema 字段，您可以直接发布或添加自定义字段。",
  sourceBadgeLabels: {
    "remote-existing": "远程已有",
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

  remoteModalTitle: "远程仓库已发布文章检测与导入",
  remoteCollectionName: "选择 Astro 集合",
  remoteCollectionDesc: "切换集合会自动更新下方要检测的目标仓库目录。",
  remoteTargetDirName: "目标仓库目录",
  remoteTargetDirDesc: "输入仓库中存放文章的目录路径（支持文件夹型 index.md/mdx 与单文件 .md/mdx）。",
  btnScanRemote: "检测文章",
  remoteEmptyDirWarn: "请先输入要检测的远程仓库目录。",
  remoteScanning: (dir) => `正在扫描远程仓库目录: ${dir} ...`,
  remoteFoundCount: (count, dir) => `已在 ${dir} 检测到 ${count} 篇已发布文章`,
  remoteNoneFound: (dir) => `目录 ${dir} 中未检测到任何 Markdown 文章。`,
  remoteScanFailed: (msg) => `扫描失败: ${msg}`,
  remoteSearchPlaceholder: "按标题、slug、标签或摘要过滤...",
  btnSelectAll: "全选",
  btnDeselectAll: "取消全选",
  remoteFilterEmpty: "没有符合过滤条件的文章。",
  remoteLocalLinkedBadge: "本地已关联",
  remoteMetaDate: "日期",
  remoteMetaTags: "标签",
  btnInspectArticle: "查看信息",
  btnImportOne: "下载导入",
  btnBackToList: "← 返回列表",
  btnOpenOnGitHub: "在 GitHub 查看",
  btnImportThisArticle: "下载导入此文章",
  remoteDetailSlug: "Slug / 目录名",
  remoteDetailPath: "仓库文件路径",
  remoteDetailFormat: "文章格式",
  remoteDetailPubDate: "发布日期",
  remoteDetailUpdatedDate: "更新日期",
  remoteDetailDraft: "草稿状态",
  remoteDetailTags: "标签",
  remoteDetailDescription: "摘要 / 描述",
  remoteDetailWordCount: "正文字符数",
  remoteDetailLocalNote: "已关联本地笔记",
  remoteDetailAttachmentsHeading: "远程目录附件",
  remoteLoadingAttachments: "正在加载附件列表...",
  remoteNoAttachments: "该文章目录下没有额外附件。",
  remoteDetailFrontmatterHeading: "完整 Frontmatter",
  remoteDetailBodyPreviewHeading: "正文预览",
  remoteImportHeading: "下载导入到本地 Obsidian",
  remoteLocalDirName: "本地 Obsidian 目标目录",
  remoteLocalDirDesc: "留空则导入到 Vault 根目录；可输入新路径或从已有目录选择。",
  remoteIncludeAttachmentsName: "同时下载文章附件",
  remoteIncludeAttachmentsDesc: "自动拉取远程文章目录中的图片等附件并保持本地引用可用。",
  remoteSubfolderName: "每篇文章独立子目录",
  remoteSubfolderDesc: "开启后保存为「目标目录/slug/标题.md」（与附件同目录，避免文件名冲突）。",
  remoteOverwriteLocalName: "覆盖本地已存在的同名文件",
  remoteOverwriteLocalDesc: "关闭时若本地已存在同名笔记将自动跳过。",
  btnClose: "关闭",
  btnImportSelected: (count) => `下载导入选中 (${count})`,
  btnImporting: "正在导入...",
  noticeRemoteImportSummary: (imported, skipped, attachments, failed) =>
    `导入完成：成功 ${imported} 篇（附件 ${attachments} 个）${skipped > 0 ? `，跳过已存在 ${skipped} 篇` : ""}${failed > 0 ? `，失败 ${failed} 篇` : ""}`,

  exportIncludeSecretsName: "导出包含敏感密钥 (Token / API Key)",
  exportIncludeSecretsDesc: "默认关闭以保护隐私；仅在个人多设备完整迁移时建议开启。",
  exportIncludeHistoryName: "导出包含已发布历史记录",
  exportIncludeHistoryDesc: "导出笔记路径与远程 slug 的本地映射历史。",
  exportConfigName: "导出插件配置",
  exportConfigDesc: "将当前仓库设置、集合覆盖、字段描述、自动规则及发布选项导出为 JSON。",
  btnExportConfigFile: "导出为 JSON 文件",
  btnCopyConfigJson: "复制配置 JSON",
  importConfigName: "导入插件配置",
  importConfigDesc: "从导出的 JSON 文件（或插件 data.json）恢复配置；若导入文件不含密钥则保留当前密钥。",
  btnImportConfigFile: "从 JSON 文件导入",
  btnImportConfigText: "粘贴 JSON 导入",
  importModalTitle: "粘贴 JSON 导入配置",
  importModalDesc: "请粘贴由本插件导出的 JSON 配置文本（也兼容插件 data.json 原文）。",
  importModalPlaceholder: "{\n  \"pluginId\": \"astro-github-publisher\",\n  \"exportVersion\": 1,\n  ...\n}",
  btnConfirmImport: "确认导入",
  noticeExportConfigSuccess: (fileName) => `配置已导出: ${fileName}`,
  noticeCopyConfigSuccess: "配置 JSON 已复制到剪贴板。",
  noticeCopyConfigFailed: (msg) => `复制失败: ${msg}`,
  noticeImportEmptyText: "请先粘贴配置 JSON 内容。",
  noticeImportConfigSuccess: (rulesCount, overridesCount, importedSecrets) =>
    `配置导入成功：已应用 ${rulesCount} 条自动规则、${overridesCount} 个目录覆盖${importedSecrets ? "（含凭证）" : "（已保留当前本地凭证）"}。`,
  noticeImportConfigFailed: (msg) => `配置导入失败: ${msg}`,
};

const EN_STRINGS: LocaleStrings = {
  ribbonPublish: "Publish to Astro GitHub",
  ribbonBrowseRemote: "Inspect / import published Astro articles",
  commandPublishNote: "Publish current note to Astro GitHub",
  commandRefreshConfig: "Detect / refresh Astro repository config",
  commandBrowseRemote: "Inspect / import published Astro articles",
  fileMenuPublish: "Publish to Astro GitHub",
  folderMenuImportRemote: "Import remote Astro articles here",
  noticeOpenMarkdownFirst: "Please open a Markdown note before publishing.",
  noticeConfigureGitHubFirst: "Please configure GitHub Token, owner, and repository in plugin settings first.",
  noticeConfigRefreshed: (count) => `Astro config refreshed: found ${count} collection(s).`,
  noticeRefreshFailed: (msg) => `Refresh failed: ${msg}`,

  settingsTitle: "Astro GitHub Publisher settings",
  sectionGeneralHeading: "0. General & language",
  sectionGitHubHeading: "1. GitHub repository & credentials",
  sectionAstroHeading: "2. Astro collections (define) & schema",
  sectionRulesHeading: "3. Frontmatter auto-fill rules",
  sectionAIHeading: "4. AI frontmatter generation (OpenAI-compatible)",
  sectionPublishHeading: "5. Markdown conversion & directory rules",
  sectionBackupHeading: "6. Settings import & export",

  languageName: "Interface language",
  languageDesc: "Switch UI language for settings, publish modal, and Command Palette (Ctrl+P) commands.",
  languageOptions: {
    auto: "Follow Obsidian language",
    zh: "简体中文",
    en: "English",
  },

  tokenName: "GitHub personal access token",
  tokenDesc: "Requires repository read & write access (Contents: Read and write).",
  tokenPlaceholder: "ghp_xxxxxxxxxxxx or github_pat_xxxx",
  ownerName: "Repository owner",
  ownerDesc: "GitHub username or organization name.",
  repoName: "Repository name",
  repoDesc: "Target Astro blog repository name.",
  branchName: "Target branch",
  branchDesc: "Branch to commit published articles to (leave blank to use default branch).",
  connTestName: "Connection test & detection",
  connTestDesc: "Verify GitHub credentials and auto-detect Astro content collections.",
  btnTestConnection: "Test connection",
  btnTesting: "Testing...",
  btnDetectConfig: "Detect Astro config",
  btnDetecting: "Detecting...",
  noticeConnSuccess: (fullName, defaultBranch, canPush) =>
    `Connected: ${fullName} (default branch: ${defaultBranch}${canPush ? "" : ", warning: no push permission"})`,
  noticeConnFailed: (msg) => `Connection failed: ${msg}`,
  noticeDetectSuccess: (count) => `Detection complete: found ${count} collection(s).`,
  noticeDetectFailed: (msg) => `Detection failed: ${msg}`,

  repoStatusItemName: "Repository detection status",
  repoNotDetectedYet: "No repository config detected yet. Enter GitHub credentials above and click \"Detect Astro config\".",
  repoStatusLine: (isAstro, configPath) =>
    `Astro repo: ${isAstro ? "Confirmed" : "astro.config not found"} | Config file: ${configPath ?? "Not found"}`,
  repoWarningsPrefix: "Warnings",
  remoteSettingsItemName: "Published articles detection & import",
  remoteSettingsItemDesc: "Scan target repo directories, inspect remote article metadata, and download into Obsidian.",
  btnBrowseRemoteArticles: "Inspect / import remote articles",
  defaultCollectionName: "Default collection (define)",
  defaultCollectionDesc: "Select the target collection defined via defineCollection in the repository.",
  collectionDetailsItemName: "Directory & schema field descriptions",
  collectionDetailsItemDesc: "Override target directory and customize field descriptions for AI.",
  dirOverrideName: "Detected directory (optional override)",
  dirOverrideDesc: (dir, loaderType) => `Detected directory: ${dir} (${loaderType})`,
  schemaFieldsHeading: (count) =>
    `Detected frontmatter fields (${count}) — customize descriptions to guide AI generation`,
  noSchemaFieldsDesc: "No Zod schema fields parsed for this collection. You can fill fields manually or preserve existing frontmatter.",
  schemaTableHeaders: ["Field", "Type", "Required", "Default", "Description (for AI)", "Action"],
  requiredYes: "Required",
  requiredNo: "Optional",
  schemaDescPlaceholderDefault: "Describe field (e.g. 2-5 concise technical tags)",
  schemaDescPlaceholderFromZod: (desc) => `Schema: ${desc}`,
  btnAddAutoRule: "+ Auto rule",
  noticeRuleAdded: (fieldName) => `Added auto-fill rule for "${fieldName}"`,

  rulesItemName: "Auto-fill rules list",
  rulesItemDesc: "Configure rules for fields like id/slug (pinyin URL slug, word count, reading time, templates, etc.).",
  rulesSectionIntro:
    "When note frontmatter differs from target fields, smart alias matching runs first, followed by these rules. Supports pinyin URL slugs for id/slug, word count, reading time, and template expressions.",
  ruleScopeTitle: "Target collection",
  ruleAllCollections: "All collections (*)",
  ruleTargetPlaceholder: "Target field (e.g. id / pubDate)",
  ruleSourceTitle: "Fill source",
  ruleOverwriteTitle: "Overwrite existing frontmatter value",
  ruleOverwriteLabel: "Overwrite",
  ruleEnabledLabel: "Enabled",
  btnDeleteRule: "Delete",
  btnAddRule: "+ Add rule",
  btnResetRules: "Reset defaults",
  sourceTypeLabels: {
    frontmatter: "Frontmatter key mapping",
    noteTitle: "Article title (title / H1 / filename)",
    fileName: "Note filename",
    folderName: "Parent folder name",
    pinyinSlug: "Title to pinyin URL slug",
    titleSlug: "Title to URL slug (preserve chars)",
    shortHash: "Deterministic short hash ID",
    currentDate: "Current publish date",
    fileCreatedDate: "File created date",
    fileModifiedDate: "File modified date",
    excerpt: "First paragraph excerpt",
    firstImage: "First image in note",
    inlineTags: "Extract inline #tags",
    wordCount: "Body word count",
    readingTime: "Estimated reading minutes",
    static: "Static value",
    template: "Template expression ({{...}})",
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

  aiBaseUrlName: "API base URL",
  aiBaseUrlDesc: "OpenAI-compatible endpoint URL, e.g. https://api.openai.com/v1.",
  aiApiKeyName: "API key",
  aiApiKeyDesc: "Bearer API key (leave blank for local unauthenticated endpoints like Ollama).",
  aiModelName: "Model",
  aiModelDesc: "Click \"Fetch models\" to load available models, or type a model ID manually.",
  aiModelSelectPlaceholder: "-- Select from fetched models --",
  aiModelInputPlaceholder: "e.g. gpt-4o-mini / deepseek-chat",
  btnFetchModels: "Fetch models",
  btnFetchingModels: "Fetching...",
  noticeModelsFetched: (count) => `Fetched ${count} model(s).`,
  aiReasoningName: "Reasoning effort",
  aiReasoningDesc: "For reasoning models supporting reasoning_effort; choose \"Disabled\" to omit this parameter.",
  aiReasoningOptions: {
    none: "Disabled (default)",
    low: "Low (low)",
    medium: "Medium (medium)",
    high: "High (high)",
  },

  preferRemoteFrontmatterName: "Prefer remote frontmatter when updating",
  preferRemoteFrontmatterDesc: "When an existing remote article is detected during publishing, prioritize remote frontmatter values and fill only missing fields locally.",
  preserveExtraName: "Preserve unmapped frontmatter fields",
  preserveExtraDesc: "When disabled, only fields declared in the target Astro schema are output.",
  cleanupStaleName: "Clean up stale attachments on overwrite",
  cleanupStaleDesc: "Remove unreferenced attachments in the article directory when overwriting an existing post.",
  slugModeName: "Directory & attachment naming mode",
  slugModeDesc: "By default preserves original characters (including CJK) and replaces spaces/special chars with hyphens (-).",
  slugModeOptions: {
    preserve: "Preserve title characters, escape spaces & special chars (default)",
    pinyin: "Convert Chinese to pinyin (ASCII only)",
  },
  includeHashName: "Always append short hash to directory",
  includeHashDesc: "By default a short hash is appended only on collisions or symbol-only titles; when enabled, all article folders include a deterministic hash.",
  calloutModeName: "Obsidian callout conversion",
  calloutModeDesc: "Convert `> [!note]` callouts to standard Astro-compatible Markdown.",
  calloutModeOptions: {
    blockquote: "Standard blockquote (> **Note: title**)",
    "gfm-alert": "GFM alert (> [!NOTE])",
    keep: "Keep as-is",
  },
  commitTemplateName: "Commit message template",
  commitTemplateDesc: "Supported variables: {{collection}}, {{slug}}, {{title}}",

  modalTitle: (fileName) => `Publish to Astro GitHub: ${fileName}`,
  modalDetectingConfig: "Connecting to GitHub and detecting Astro config...",
  modalDetectFailed: (msg) =>
    `Failed to auto-detect Astro config: ${msg}. Please configure GitHub credentials in plugin settings first.`,
  modalNoCollections: "No Astro defineCollection entries found in the repository. Please check your repo or settings.",
  modalTargetCollectionName: "Target collection (define)",
  modalConfigFileDesc: (path) => `Config file: ${path ?? "Unknown"}`,
  modalSlugName: "Unique article directory (slug)",
  modalSlugDesc:
    "Preserves title characters and escapes spaces/special characters to hyphens (-). Re-publishing with the same title overwrites the directory.",
  btnRegenerateSlug: "Regenerate from title",
  modalTargetPath: (path) => `Target path: ${path}`,
  modalInvalidSlug: "Invalid directory name: no spaces or special characters allowed (letters, numbers, and hyphens only).",
  modalCheckingRepo: "Checking repository for existing article with the same title...",
  modalRepoCheckError: (msg) => `Repository check failed: ${msg}`,
  modalOverwriteBadge: "Overwrite update: found existing directory with the same title; this publish will overwrite it.",
  modalCollisionWarning: "Warning: directory exists with a different title. Click \"Regenerate from title\" to disambiguate.",
  modalNewPublishBadge: "New publish: a new unique article directory will be created.",
  modalPreferRemoteFrontmatterToggle: (path) =>
    `Existing remote article detected (${path}) — prefer remote frontmatter`,
  modalFrontmatterHeading: "Frontmatter fields",
  btnAIFillMissing: "✨ AI fill empty",
  btnAIFillMissingTitle: "Generate values with AI only for missing or empty fields",
  btnAIFillAll: "✨ AI generate all",
  btnAIFillAllTitle: "Regenerate all writable fields with AI based on note content and field descriptions",
  modalNoSchemaInModal: "Target collection has no defined schema fields. You can publish directly.",
  sourceBadgeLabels: {
    "remote-existing": "Remote existing",
    rule: "Auto rule",
    "frontmatter-exact": "Exact match",
    "frontmatter-alias": "Smart alias",
    "smart-inference": "Inferred",
    "schema-default": "Schema default",
    ai: "AI generated",
    manual: "Manual",
    missing: "Missing",
  },
  modalSelectEmptyOption: "-- Select --",
  modalArrayPlaceholder: "Comma-separated, e.g. astro, obsidian",
  modalInputPlaceholder: (fieldName) => `Enter ${fieldName}`,
  modalAttachmentsHeading: (count) => `Local attachments & content check (${count} file(s))`,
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

  remoteModalTitle: "Inspect & import remote Astro articles",
  remoteCollectionName: "Astro collection",
  remoteCollectionDesc: "Switching collections updates the target repository directory below.",
  remoteTargetDirName: "Target repository directory",
  remoteTargetDirDesc: "Repository path containing articles (supports folder index.md/mdx and flat .md/mdx files).",
  btnScanRemote: "Scan articles",
  remoteEmptyDirWarn: "Please enter a repository directory to scan.",
  remoteScanning: (dir) => `Scanning repository directory: ${dir} ...`,
  remoteFoundCount: (count, dir) => `Found ${count} published article(s) in ${dir}`,
  remoteNoneFound: (dir) => `No Markdown articles found in ${dir}.`,
  remoteScanFailed: (msg) => `Scan failed: ${msg}`,
  remoteSearchPlaceholder: "Filter by title, slug, tag, or description...",
  btnSelectAll: "Select all",
  btnDeselectAll: "Deselect all",
  remoteFilterEmpty: "No articles match the current filter.",
  remoteLocalLinkedBadge: "Linked locally",
  remoteMetaDate: "Date",
  remoteMetaTags: "Tags",
  btnInspectArticle: "View info",
  btnImportOne: "Import",
  btnBackToList: "← Back to list",
  btnOpenOnGitHub: "Open on GitHub",
  btnImportThisArticle: "Import this article",
  remoteDetailSlug: "Slug / folder",
  remoteDetailPath: "Repository path",
  remoteDetailFormat: "Format",
  remoteDetailPubDate: "Publish date",
  remoteDetailUpdatedDate: "Updated date",
  remoteDetailDraft: "Draft",
  remoteDetailTags: "Tags",
  remoteDetailDescription: "Description",
  remoteDetailWordCount: "Body characters",
  remoteDetailLocalNote: "Linked local note",
  remoteDetailAttachmentsHeading: "Remote folder attachments",
  remoteLoadingAttachments: "Loading attachments...",
  remoteNoAttachments: "No additional attachments in this article folder.",
  remoteDetailFrontmatterHeading: "Full frontmatter",
  remoteDetailBodyPreviewHeading: "Body preview",
  remoteImportHeading: "Download & import to Obsidian",
  remoteLocalDirName: "Local Obsidian folder",
  remoteLocalDirDesc: "Leave empty for vault root; type a new path or choose an existing folder.",
  remoteIncludeAttachmentsName: "Download attachments",
  remoteIncludeAttachmentsDesc: "Fetch images and assets from the remote article folder and keep links working.",
  remoteSubfolderName: "Subfolder per article",
  remoteSubfolderDesc: "Save as <target>/<slug>/<title>.md alongside attachments to avoid filename collisions.",
  remoteOverwriteLocalName: "Overwrite existing local files",
  remoteOverwriteLocalDesc: "When disabled, existing local files with the same path are skipped.",
  btnClose: "Close",
  btnImportSelected: (count) => `Import selected (${count})`,
  btnImporting: "Importing...",
  noticeRemoteImportSummary: (imported, skipped, attachments, failed) =>
    `Import complete: ${imported} imported (${attachments} attachment(s))${skipped > 0 ? `, ${skipped} skipped` : ""}${failed > 0 ? `, ${failed} failed` : ""}`,

  exportIncludeSecretsName: "Include secrets in export (token / API key)",
  exportIncludeSecretsDesc: "Disabled by default for safety; enable only when migrating between your own trusted devices.",
  exportIncludeHistoryName: "Include published history",
  exportIncludeHistoryDesc: "Include local note-to-slug publish mapping history in the export.",
  exportConfigName: "Export settings",
  exportConfigDesc: "Export repository settings, directory overrides, field descriptions, auto-fill rules, and publish options as JSON.",
  btnExportConfigFile: "Export to JSON file",
  btnCopyConfigJson: "Copy JSON",
  importConfigName: "Import settings",
  importConfigDesc: "Restore settings from an exported JSON file (or data.json). Existing local secrets are preserved if omitted.",
  btnImportConfigFile: "Import from JSON file",
  btnImportConfigText: "Paste JSON to import",
  importModalTitle: "Import settings from JSON",
  importModalDesc: "Paste configuration JSON exported by this plugin (or raw data.json content).",
  importModalPlaceholder: "{\n  \"pluginId\": \"astro-github-publisher\",\n  \"exportVersion\": 1,\n  ...\n}",
  btnConfirmImport: "Import settings",
  noticeExportConfigSuccess: (fileName) => `Settings exported: ${fileName}`,
  noticeCopyConfigSuccess: "Settings JSON copied to clipboard.",
  noticeCopyConfigFailed: (msg) => `Copy failed: ${msg}`,
  noticeImportEmptyText: "Please paste configuration JSON first.",
  noticeImportConfigSuccess: (rulesCount, overridesCount, importedSecrets) =>
    `Settings imported: ${rulesCount} auto-fill rule(s), ${overridesCount} directory override(s)${importedSecrets ? " (with credentials)" : " (kept local credentials)"}.`,
  noticeImportConfigFailed: (msg) => `Import failed: ${msg}`,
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
