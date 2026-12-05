import { marked } from 'marked';
import { buildAuthors, projectAuthorKey } from './authors.mjs';
import { buildLandscapeIndex, loadCategories, loadProjects, loadSignals, loadTaxonomy } from '../../scripts/lib.mjs';
import { DIMENSIONS, MAX_POINTS } from './levels.mjs';

marked.use({
  gfm: true,
});

// Cache expensive data loads — getProjects() reads/parse 1288+ md files each call
let _projectsCache = null;
let _authorsCache = null;
let _categoriesCache = null;
let _taxonomyCache = null;
let _landscapeIndexCache = null;
const _markdownCache = new Map();

// Baseline requirements every new submission must meet. scripts/triage-submission.mjs
// enforces these same numbers, so the published standards and the checks cannot drift.
export const INCLUSION = {
  minStars: 200,
  minAgeDays: 60,
  maxInactiveDays: 90,
};

export const SITE = {
  title: 'AI Native Landscape',
  description: 'The ecosystem map for building AI Native systems.',
  image: '/og-wide.jpg',
  imageSquare: '/og.jpg',
  url: 'https://landscape.jimmysong.io',
  copyrightStartYear: 2017,
  license: 'Apache-2.0',
  mainSite: 'https://jimmysong.io',
  scoreApiBase: 'https://ai-oss-rank-worker.jimmysong.io',
  repo: 'https://github.com/rootsongjc/ai-native-landscape',
  starRepo: 'https://github.com/rootsongjc/ai-native-landscape',
  issueNew: 'https://github.com/rootsongjc/ai-native-landscape/issues/new?template=add-project.yml',
};

export const UI = {
  zh: {
    htmlLang: 'zh-CN',
    homePageTitle: 'AI 原生全景图',
    landscapeTitle: 'AI 原生全景图',
    subsiteLabel: 'jimmysong.io 出品',
    navMainSite: '主站',
    navLandscape: '全景图',
    navCategories: '分类',
    navBrowseProjects: '浏览项目',
    navMethodology: '评分体系',
    navSubmit: '提交项目',
    navAbout: '关于',
    navTomb: '项目墓地',
    navGithub: 'GitHub',
    navRepository: '开源仓库',
    footer: '© jimmysong.io',
    homeHeroHeadline: '发现开源 AI 项目',
    heroDescription: '探索经过人工精选和多维评分的开源工具、智能体、运行时、平台与基础设施。',
    homeViewLabel: '首页视图',
    homeViewMap: '全景图',
    homeViewList: '列表',
    lmapTitle: 'AI 开源全景图',
    lmapDescription: '一张图看清所有活跃项目及其所属分类。悬停或点击任意 Logo 查看详情，可下载为 PNG 或 PDF。',
    lmapSearch: '在全景图中高亮项目',
    lmapMatches: '{count} 个匹配',
    lmapZoomIn: '放大',
    lmapZoomOut: '缩小',
    lmapFullscreen: '全屏',
    lmapExitFullscreen: '退出全屏',
    lmapDownloadPng: '下载 PNG',
    lmapDownloadPdf: '下载 PDF',
    lmapGenerating: '生成中',
    lmapExportFailed: '导出失败，请重试',
    lmapDetails: '查看详情',
    lmapScore: '评分',
    lmapClose: '关闭',
    lmapNote: '大图标为成熟级别的项目；各子分类内按级别和评定总分排序。',
    homeStartTitle: '从这里开始',
    homeStartDescription: '搜索项目，或按技术领域、评分方法和生命周期探索',
    homeStartSearchTitle: '搜索项目',
    homeStartSearchBody: '输入项目、标签或技术需求',
    homeStartCategoriesTitle: '按技术域浏览',
    homeStartCategoriesBody: '按生态结构缩小范围',
    homeStartMethodologyTitle: '查看评分方法',
    homeStartMethodologyBody: '了解评分和收录规则',
    homeCategoryOverviewTitle: '全部技术领域',
    homeCategoryOverviewDescription: '按技术领域浏览项目，并可直接进入细分目录',
    homeDirectorySummary: '展开后可筛选、排序、切换热力图并查看所有项目',
    scopeFeatureEngineering: 'AI Native',
    scopeFeatureOpenSource: '完全开源',
    scopeFeatureCurated: '人工精选',
    scopeFeatureScored: '评分推荐',
    scopeFeatureNoModels: '不含基础模型',
    scopeFeatureMaintained: '持续更新',
    scopeBoundary: '面向 AI Native 时代的工具、Agent、运行时、平台与基础设施生态地图。',
    metaDescription: '面向 AI Native 时代的工具、Agent、运行时、平台与基础设施生态地图。',
    projects: '项目',
    categories: '分类',
    featured: '精选',
    search: '搜索',
    searchPlaceholder: '搜索项目、标签、分类、子类...',
    searchModalPlaceholder: '搜索项目名称、标签、分类...',
    searchModalNoResults: '没有匹配的项目',
    searchModalHint: '按 ESC 关闭  ·  Enter 跳转',
    filterPlaceholder: '筛选当前列表...',
    clearFilter: '清除筛选',
    category: '分类',
    allCategories: '全部分类',
    status: '状态',
    allStatus: '全部状态',
    sort: '排序',
    score: '评分',
    scoreLabels: {
      mustWatch: '重点关注',
      strongRecommendation: '强烈推荐',
      worthTrying: '值得尝试',
      monitorProgress: '持续观察',
      exploreCarefully: '谨慎评估',
    },
    name: '名称',
    ossDate: '开源时间',
    downloadJson: '下载 JSON',
    submitProject: '提交项目',
    details: '详情',
    noProjects: '没有项目匹配当前筛选条件。',
    back: '返回全景图',
    website: '官网',
    projectFacts: '项目信息',
    license: '许可证',
    author: '作者',
    authorProjects: '作者项目',
    authorProjectsDescription: '该作者在本站收录的开源项目，涵盖所有技术分类。',
    browseAuthorProjects: '查看 {author} 的所有收录项目',
    openSourced: '开源时间',
    repository: '仓库',
    source: '数据来源',
    scoreBreakdown: '评分拆解',
    scoreLoading: '评分加载中',
    scoreUnavailable: '评分暂不可用',
    overallHealth: '综合健康度',
    activity: '活跃度',
    community: '社区参与度',
    quality: '影响力',
    sustainability: '持续性',
    unknown: '未知',
    levels: {
      mature: '成熟',
      growing: '成长',
      emerging: '新兴',
    },
    statuses: {
      tracked: '已跟踪',
      recommended: '推荐使用',
      worthWatching: '值得关注',
      newlyAdded: '新收录',
    },
    githubMetrics: 'GitHub 指标',
    stars: 'Stars',
    forks: 'Forks',
    openIssues: 'Open Issues',
    contributors: '贡献者',
    owner: '所属组织',
    primaryLanguage: '主语言',
    lastCommit: '最近提交',
    commitsLastYear: '年度提交',
    repoCreatedAt: '创建时间',
    daysAgo: '天前',
    hoursAgo: '小时前',
    justNow: '刚刚',
    submitTitle: '提交开源 AI 项目',
    submitDescription: '欢迎提交缺失项目、修正分类、补充链接或改进评分信号。数据通过双语 Markdown 维护，Issue 会引导贡献者提供可验证信息。',
    addProject: '新增项目',
    addProjectDescription: '如果项目还没有收录，请使用项目提交 Issue 表单。',
    openIssueForm: '打开 Issue 表单',
    updateProject: '更新项目数据',
    updateProjectDescription: '结构化 YAML 修改建议通过 Pull Request 提交。提交前请运行校验。',
    dataRules: '数据规则',
    dataRulesDescription: '每个项目需要 GitHub 仓库、中英文描述、大类与子类 key、标签与状态。评分通过运行时网络请求获取。',
    languageLabel: 'English',
    themeToggleAria: '切换主题',
    themeSystem: '跟随系统',
    themeDark: '深色模式',
    themeLight: '浅色模式',
    directoryTitle: '分类导航',
      directoryTitle: '分类浏览',
      directoryDescription: '按技术领域探索 AI Native 生态。',
      curatedBy: 'Curated by Jimmy Song',
    browseByCategory: '按分类浏览',
      featuredDiscover: '项目全景',
    projectLandscapeDescription: '浏览并导出 AI Native 生态中的项目分布与代表项目。',
    topScore: '高评分',
    newest: '最新加入',
    searchResults: '搜索结果',
    browseFilterTitle: '浏览与筛选',
    searchSectionDescription: '优先搜索、排序、筛选并切换视图，而不是先阅读长介绍。',
    skillGuideCmd1: 'npx skills add rootsongjc/ai-native-landscape --skill landscape-search',
    skillGuideCmd1Label: 'Claude Code',
    skillGuideCmd2: 'npx landscape-search',
    skillGuideCmd2Label: 'Cursor / Copilot / Codex / Cline / Aider',
    skillGuideExample1: '"帮我找一个支持 MCP 协议的 Agent 框架"',
    skillGuideExample2: '"推荐一些轻量级 RAG 工具"',
    toolbarSearchLabel: 'Search',
    toolbarSortLabel: 'Sort',
    toolbarFilterLabel: 'Filter',
    toolbarViewLabel: 'View',
    toolbarExportLabel: '导出',
    toolbarSearchPlaceholder: '搜索项目...',
    toolbarSortDefault: '默认排序',
    toolbarSortScore: '按分数',
    toolbarSortName: '按名称',
    toolbarSortAdded: '按收录时间',
    toolbarSortOssDate: '按开源时间',
    toolbarAllStatus: '全部状态',
    toolbarStatusRecommended: '推荐使用',
    toolbarStatusWorthWatching: '值得关注',
    toolbarStatusNewlyAdded: '新收录',
    toolbarStatusInactive: '不活跃',
    toolbarStatusArchived: '已归档',
    viewCategory: '进入分类',
    filterByTag: '标签筛选',
    filterTagPlaceholder: '搜索标签',
    tags: '标签',
    projectSignals: '项目指标',
    customLicense: '自定义或未识别许可证',
    allTags: '全部标签',
    subCategory: '子类',
    allSubCategories: '全部子类',
    resetFilters: '重置筛选',
    allProjectsTitle: '全部项目',
    allProjectsDescription: '搜索、筛选和排序 AI 原生开源项目目录。',
    allProjectsIntro: '按名称、分类、状态或标签查找项目。',
    previousPage: '上一页',
    nextPage: '下一页',
    projectLevel: '项目级别',
    allLevels: '全部级别',
    projectsPerPage: '每页项目数',
    pageCount: '第 {start}–{end} 项，共 {count} 项',
    sortScoreLoading: '正在加载评分以完成排序…',
    categoryJump: '跳转到子分类',
    legacyCategoryNotice: '这是旧分类兼容页，结果已按新分类体系聚合。',
    createdBy: '由 Jimmy Song 长期维护',
    scopeStatement: '这是一个长期维护的 AI Native 技术生态地图。',
    authorityStatement: '关注 Agent、MCP、Context Engineering、RAG、AI Runtime、AI Infrastructure 与 AI Native Tooling。',
    whatIsTitle: '这是一个什么网站',
    whatIsBody: 'AI Native Landscape 是一个长期维护的 AI Native 技术生态地图，帮助开发者理解 AI Native 技术栈，并发现值得关注的项目。',
    whatNotTitle: '这不是什么网站',
    whatNotBody: '它不是 AI 新闻站、AI 工具导航站、AI 产品排行榜，也不是大模型目录。',
    whyTrustTitle: '为什么值得信任',
    whyTrustBody: '全部项目要求可追溯仓库与双语描述，评分维度公开，导出数据可复核，并持续进行人工精选维护。',
    howToUseTitle: '如何开始',
    howToUseStep1: '先使用搜索、排序与筛选快速收敛候选项目。',
    howToUseStep2: '再按分类浏览理解 AI Native 技术栈和相邻工具关系。',
    howToUseStep3: '最后进入项目详情页查看评分、状态与辅助事实信息。',
    methodologyTitle: '评分体系与收录标准',
    methodologyDescription: 'AI Native Landscape 使用 4 维评分模型对开源项目进行综合评估，并遵循严格的收录与维护标准，确保数据可验证、可追溯。',
    methodologyPageTitle: '评分体系与收录标准',
    methodologyPageDescription: '了解 AI Native Landscape 的评分体系、收录标准以及项目参考状态管理方式。',
    scoringModel: '评分维度',
    scoringModelDescription: '综合健康度为 0-100 分，由以下四个维度加权计算得出。',
    activity: '活跃度',
    activityDescription: '衡量项目的近期开发活跃程度，包括提交频率、Issue 响应速度、Release 节奏等。活跃度越高说明项目在持续迭代。',
    community: '社区参与度',
    communityDescription: '评估社区贡献者数量、PR 合并速度、讨论活跃度以及生态插件/工具数量。反映项目的社区活力。',
    quality: '影响力',
    qualityDescription: '综合评估 GitHub Star 数、Fork 数、被依赖关系和引用情况。体现项目在整个生态中的实际使用价值。',
    sustainability: '持续性',
    sustainabilityDescription: '分析项目的维护年限、核心团队稳定性、商业支持和长期路线图。判断项目能否持续健康发展。',
    curationStandards: '收录标准',
    curationStandardsDescription: '新提交的项目必须满足以下全部条件，才会进入维护者审核。每个提交都会自动检查这些条件。',
    curationRule1: '公开的 GitHub 仓库，不是 fork，也未归档。',
    curationRule2: '带有 GitHub 能识别的开源许可证。',
    curationRule3: `GitHub star 不少于 ${INCLUSION.minStars}。`,
    curationRule4: `仓库创建已满 ${INCLUSION.minAgeDays} 天，且最近 ${INCLUSION.maxInactiveDays} 天内有提交。`,
    curationRule5: '是软件项目，而不是 awesome 列表、提示词合集、纯文档仓库或落地页。',
    curationRule6: '尚未被收录，并且能归入现有的某个子分类。',
    curationNote: '满足以上条件只代表可以进入审核，不保证收录：维护者还会判断项目与 AI Native 的相关性，以及在项目密集的分类中是否有明确的差异点。知名组织的新项目可由维护者破例收录。标准生效前已收录的项目继续保留。未达标的项目在达标后可以在原 issue 中回复 /recheck 重新检查。',
    projectLevels: '项目级别',
    projectLevelsDescription: '每个项目都有一个级别：成熟、成长或新兴。级别不由人工指定，也没有“精选”项目，它完全由公开数据计算得出。级别衡量的是项目的健康度：综合健康度占的分量最重，其余维度用来确认这个分数背后有真实的贡献者、持续的开发和一定的历史。star 数、是否加入基金会、是否厂商中立都不参与评定。本站不隶属于任何基金会，级别不代表任何机构的认证或背书。',
    levelDimensionsTitle: '评定维度',
    levelDimensionsDescription: '共 {count} 个维度，满分 {max} 分。每个维度取所满足的最高一档，都不满足计 0 分。',
    levelDimension: '维度',
    levelScoring: '计分',
    levelPointsLabel: '{points} 分',
    levelDimensions: {
      health: { name: '社区健康', description: '评分体系给出的综合健康度，综合了活跃度、社区参与度、影响力和持续性。这是权重最高的维度。' },
      contributors: { name: '贡献者规模', description: '向仓库贡献过代码的人数，反映项目是否依赖少数人。' },
      activity: { name: '持续活跃', description: '最近一年的提交量和最近一次提交的时间。' },
      trackRecord: { name: '项目历史', description: '仓库存在的时间，反映项目是否经过时间检验。' },
    },
    levelRulesTitle: '级别划分',
    levelRule: {
      mature: '总分 {min} 分，即所有维度都拿到满分。',
      growing: '总分不低于 {min} 分，且{required}。',
      emerging: '已满足收录标准、但未达到成长级别的项目，包括新项目和早期项目。',
    },
    levelRequiredPoints: '{dimension}不低于 {points} 分',
    levelDescriptions: {
      mature: '社区健康、贡献者众多、持续活跃，并且经过了时间检验。',
      growing: '已有稳定的社区和开发节奏，但在部分维度上仍有差距。',
      emerging: '仍在早期，或暂时缺少足够的社区和活跃度信号。',
    },
    levelNotesTitle: '规则说明',
    levelNote1: '数据来自评分服务采集的 GitHub 指标，每周同步一次并提交到仓库的 data/signals.json；级别变动以 Pull Request 的形式公开记录。',
    levelNote2: '维护者不能调整单个项目的级别，只能修改对所有项目生效的标准。项目的数据变化后，级别会自动升降。',
    levelNote3: '全景图和各分类中的默认排序依次为：级别、总分、综合健康度、名称。成熟级别的项目在全景图中以大图标显示。',
    levelSyncedAt: '当前级别基于 {date} 的数据。',
    levelBreakdown: '{level} · {total}/{max} 分',
    howToSubmit: '如何提交项目',
    howToSubmitDescription: '如果你发现一个值得收录的开源 AI 项目，可以通过以下步骤提交。',
    submitStep1: '确认项目不在当前列表中（使用搜索功能检查）。',
    submitStep2: '点击「提交项目」，通过 GitHub Issue 表单填写项目信息。',
    submitStep3: '系统会自动检查收录标准并在 issue 中回复结果；达标的项目由维护者审核后收录。',
    howToUpdate: '如何变更项目',
    howToUpdateDescription: '如果项目信息需要更新（分类调整、地址变更等），可以按以下方式操作。',
    updateStep1: '通过 GitHub Pull Request 直接修改 data/projects/ 目录下的 YAML 文件。',
    updateStep2: '提交前运行 npm run validate 确保数据格式正确。',
    updateStep3: '维护者审核通过后会自动生效。',
    howToRemove: '项目何时被移除',
    howToRemoveDescription: '不再维护的项目会从 Landscape 中移除，并记录在项目墓地页面。项目可能因以下原因被移除。',
    removeReason1: '项目仓库已被归档或删除。',
    removeReason2: '项目连续 6 个月以上无任何提交或 Release。',
    removeReason3: '项目明确声明已停止维护或推荐用户迁移。',
    removeReason4: '移除通过 Pull Request 完成并由维护者审核；项目恢复维护后可以重新提交。',
    scoringRange: '评分等级',
    scoreRange90: '重点关注',
    scoreRange90Desc: '综合评分 ≥ 90，代表项目在各维度表现优异。',
    scoreRange80: '强烈推荐',
    scoreRange80Desc: '综合评分 ≥ 80，项目成熟度高、社区活跃。',
    scoreRange70: '值得尝试',
    scoreRange70Desc: '综合评分 ≥ 70，项目有潜力但仍有提升空间。',
    scoreRange60: '持续观察',
    scoreRange60Desc: '综合评分 ≥ 60，项目在早期阶段或有波动。',
    scoreRangeBelow: '谨慎评估',
    scoreRangeBelowDesc: '综合评分 < 60，建议充分测试后再采用。',
    aboutPageTitle: '关于 AI Native Landscape',
    aboutPageDescription: 'AI Native Landscape 是一个长期维护的 AI Native 技术生态地图。',
    aboutHeroTitle: '关于 AI Native Landscape',
    aboutHeroDescription: 'AI Native Landscape 是一个长期维护的 AI Native 技术生态地图，帮助开发者理解 AI Native 技术栈，并发现值得关注的项目。',
    aboutFocusTitle: '我们关注',
    aboutFocusItems: ['Agent 系统', 'MCP', '上下文工程', 'RAG', 'AI 运行时', 'AI 基础设施', 'AI Native 工具链'],
    aboutExcludeTitle: '我们不收录',
    aboutExcludeItems: ['闭源产品', '单纯的大模型', '纯学术论文'],
    aboutGoalTitle: '目标',
    aboutGoalBody: '帮助开发者理解 AI Native 技术栈，并发现值得关注的项目。',
    aboutTrustItems: ['仅收录可验证的开源仓库与基础项目元数据', '提供双语描述、分类体系与结构化导出', '评分模型公开，维护标准透明', '持续精选与维护，而非一次性聚合抓取'],
    aboutJimmyTitle: '关于 Jimmy Song',
    aboutJimmyRoles: ['《Kubernetes Handbook》作者', 'CNCF Ambassador', '云原生社区创始人', 'AI 基础设施与平台工程实践者'],
    aboutJimmyDescription: 'Jimmy Song 长期关注云原生、平台工程与 AI 基础设施，是 AI Native Landscape 的发起者与持续维护者。这个项目延续了他一贯的开源策展方式：用结构化数据、明确分类和可验证信号，帮助开发者理解快速演进的 AI Native 技术生态。',
    aboutCtaMethodology: '查看评分体系',
    aboutCtaSubmit: '提交项目',
    footerTitle: 'AI Native Landscape',
    footerDescription: '面向 AI 原生时代的工具、平台与基础设施生态地图。',
    footerCuratedBy: '由 Jimmy Song 长期维护',
    footerResources: '资源',
    footerCommunity: '社区',
    footerBlog: '博客',
    footerBook: '图书',
    footerMethodology: '评分体系',
    footerSubmit: '提交项目',
    footerLandscape: '全景图',
    footerCategories: '分类浏览',
    footerAbout: '关于',
    footerMainSite: 'jimmysong.io',
    viewGrid: '卡片',
    viewHeatmap: '热力图',
    starCta: '在 GitHub 上关注',
    starCtaRepo: 'rootsongjc/ai-native-landscape',
    heatmapTitle: 'Project Landscape',
    heatmapSubtitle: '按分类 × 评分等级展示项目分布',
    share: '分享',
    shareCard: '分享卡片',
    shareCardTitle: '分享此项目',
    downloadPng: '下载 PNG',
    copyLink: '复制链接',
    linkCopied: '链接已复制',
    generating: '生成中...',
    relatedProjects: '相关项目',
  },
  en: {
    htmlLang: 'en',
    homePageTitle: 'AI Native Landscape',
    landscapeTitle: 'AI Native Landscape',
    subsiteLabel: 'by jimmysong.io',
    navMainSite: 'Main Site',
    navLandscape: 'Landscape',
    navCategories: 'Categories',
    navBrowseProjects: 'Browse',
    navMethodology: 'Methodology',
    navSubmit: 'Submit',
    navAbout: 'About',
    navTomb: 'Tomb',
    navGithub: 'GitHub',
    navRepository: 'Repository',
    footer: '© jimmysong.io',
    homeHeroHeadline: 'Find open-source AI projects',
    heroDescription: 'Explore curated tools, agents, runtimes, platforms and infrastructure, with scores to guide your search.',
    homeViewLabel: 'Homepage view',
    homeViewMap: 'Landscape',
    homeViewList: 'List',
    lmapTitle: 'AI Native Landscape',
    lmapDescription: 'Every active project and the category it belongs to, in one picture. Hover or click a logo for details, or download it as PNG or PDF.',
    lmapSearch: 'Highlight projects in the landscape',
    lmapMatches: '{count} matches',
    lmapZoomIn: 'Zoom in',
    lmapZoomOut: 'Zoom out',
    lmapFullscreen: 'Fullscreen',
    lmapExitFullscreen: 'Exit fullscreen',
    lmapDownloadPng: 'Download PNG',
    lmapDownloadPdf: 'Download PDF',
    lmapGenerating: 'Generating',
    lmapExportFailed: 'Export failed, please retry',
    lmapDetails: 'View details',
    lmapScore: 'Score',
    lmapClose: 'Close',
    lmapNote: 'Larger logos are Mature projects. Each subcategory is ordered by level, then level points.',
    homeStartTitle: 'Start here',
    homeStartDescription: 'Search projects or explore by domain, methodology and lifecycle status',
    homeStartSearchTitle: 'Search projects',
    homeStartSearchBody: 'Enter a project, tag or technical need',
    homeStartCategoriesTitle: 'Browse technical domains',
    homeStartCategoriesBody: 'Explore the ecosystem by domain',
    homeStartMethodologyTitle: 'Read the methodology',
    homeStartMethodologyBody: 'See scoring and inclusion rules',
    homeCategoryOverviewTitle: 'All technical domains',
    homeCategoryOverviewDescription: 'Browse projects by domain and jump directly to a subcategory',
    homeDirectorySummary: 'Expand to filter, sort, switch to heatmap and inspect every project',
    scopeFeatureEngineering: 'AI Native',
    scopeFeatureOpenSource: 'Open Source Only',
    scopeFeatureCurated: 'Human Curated',
    scopeFeatureScored: 'Scored & Recommended',
    scopeFeatureNoModels: 'No Model Listings',
    scopeFeatureMaintained: 'Continuously Updated',
    scopeBoundary: 'The ecosystem map for building AI Native systems.',
    metaDescription: 'Explore the ecosystem of tools, agents, runtimes, platforms and infrastructure for the AI Native era.',
    projects: 'Projects',
    categories: 'Categories',
    featured: 'Featured',
    search: 'Search',
    searchPlaceholder: 'Search projects, tags, categories, subcategories...',
    searchModalPlaceholder: 'Search project names, tags, categories...',
    searchModalNoResults: 'No matching projects',
    searchModalHint: 'ESC to close  ·  Enter to open',
    filterPlaceholder: 'Filter current list...',
    clearFilter: 'Clear filters',
    category: 'Category',
    allCategories: 'All categories',
    status: 'Status',
    allStatus: 'All status',
    sort: 'Sort',
    score: 'Score',
    scoreLabels: {
      mustWatch: 'Must Watch',
      strongRecommendation: 'Strong Recommendation',
      worthTrying: 'Worth Trying',
      monitorProgress: 'Monitor Progress',
      exploreCarefully: 'Explore Carefully',
    },
    name: 'Name',
    ossDate: 'OSS date',
    downloadJson: 'Download JSON',
    submitProject: 'Submit Project',
    details: 'Details',
    noProjects: 'No projects match the current filters.',
    back: 'Back to Landscape',
    website: 'Website',
    projectFacts: 'Project Facts',
    license: 'License',
    author: 'Author',
    authorProjects: 'Author projects',
    authorProjectsDescription: 'Open-source projects by this author in the catalog, across all categories.',
    browseAuthorProjects: 'Browse all catalogued projects by {author}',
    openSourced: 'Open Sourced',
    repository: 'Repository',
    source: 'Source',
    scoreBreakdown: 'Score Breakdown',
    scoreLoading: 'Loading score',
    scoreUnavailable: 'Score unavailable',
    overallHealth: 'Overall health',
    activity: 'Activity',
    community: 'Community',
    quality: 'Impact',
    sustainability: 'Sustainability',
    unknown: 'Unknown',
    levels: {
      mature: 'Mature',
      growing: 'Growing',
      emerging: 'Emerging',
    },
    statuses: {
      tracked: 'Tracked',
      recommended: 'Recommended',
      worthWatching: 'Worth Watching',
      newlyAdded: 'Newly Added',
    },
    githubMetrics: 'GitHub Metrics',
    stars: 'Stars',
    forks: 'Forks',
    openIssues: 'Open Issues',
    contributors: 'Contributors',
    owner: 'Owner',
    primaryLanguage: 'Language',
    lastCommit: 'Last Commit',
    commitsLastYear: 'Commits/Year',
    repoCreatedAt: 'Created',
    daysAgo: 'days ago',
    hoursAgo: 'hours ago',
    justNow: 'just now',
    submitTitle: 'Submit an Open Source AI Project',
    submitDescription: 'Submit missing projects, fix categories, add links, or improve score signals. Data is maintained as bilingual Markdown and issues should include verifiable sources.',
    addProject: 'Add a project',
    addProjectDescription: 'Use the project submission issue form when the project is not listed yet.',
    openIssueForm: 'Open Issue Form',
    updateProject: 'Update project data',
    updateProjectDescription: 'Use a pull request for structured YAML updates. Run validation before opening the PR.',
    dataRules: 'Data rules',
    dataRulesDescription: 'Each project needs a GitHub repository, bilingual descriptions, stable category/subCategory keys, tags, and status. Scores are loaded at runtime over the network.',
    languageLabel: '中文',
    themeToggleAria: 'Toggle theme',
    themeSystem: 'System theme',
    themeDark: 'Dark mode',
    themeLight: 'Light mode',
    directoryTitle: 'Browse by Category',
    directoryDescription: 'Explore the AI Native ecosystem by technical domain.',
    curatedBy: 'Curated by Jimmy Song',
    browseByCategory: 'Browse by Category',
    featuredDiscover: 'Project Landscape',
    projectLandscapeDescription: 'Browse, switch views, and export the project landscape across the AI Native ecosystem.',
    topScore: 'Top Score',
    newest: 'Newly Added',
    searchResults: 'Search Results',
    browseFilterTitle: 'Browse & Filter',
    searchSectionDescription: 'Search, sort, filter, switch views, and export before you browse deeper.',
    skillGuideCmd1: 'npx skills add rootsongjc/ai-native-landscape --skill landscape-search',
    skillGuideCmd1Label: 'Claude Code',
    skillGuideCmd2: 'npx landscape-search',
    skillGuideCmd2Label: 'Cursor / Copilot / Codex / Cline / Aider',
    skillGuideExample1: '"find me an MCP-compatible agent framework"',
    skillGuideExample2: '"lightweight RAG tools for production"',
    toolbarSearchLabel: 'Search',
    toolbarSortLabel: 'Sort',
    toolbarFilterLabel: 'Filter',
    toolbarViewLabel: 'View',
    toolbarExportLabel: 'Export',
    toolbarSearchPlaceholder: 'Search projects...',
    toolbarSortDefault: 'Default',
    toolbarSortScore: 'By Score',
    toolbarSortName: 'By Name',
    toolbarSortAdded: 'By Date Added',
    toolbarSortOssDate: 'By OSS Date',
    toolbarAllStatus: 'All Status',
    toolbarStatusRecommended: 'Recommended',
    toolbarStatusWorthWatching: 'Worth Watching',
    toolbarStatusNewlyAdded: 'Newly Added',
    toolbarStatusInactive: 'Inactive',
    toolbarStatusArchived: 'Archived',
    viewCategory: 'Open category',
    filterByTag: 'Filter by tag',
    filterTagPlaceholder: 'Search tags',
    tags: 'Tags',
    projectSignals: 'Project signals',
    customLicense: 'Custom or unrecognized',
    allTags: 'All tags',
    subCategory: 'Subcategory',
    allSubCategories: 'All subcategories',
    resetFilters: 'Reset filters',
    allProjectsTitle: 'All projects',
    allProjectsDescription: 'Search, filter, and sort the catalog of open-source AI projects.',
    allProjectsIntro: 'Narrow the catalog by name, category, status, or tag.',
    previousPage: 'Previous',
    nextPage: 'Next',
    projectLevel: 'Project level',
    allLevels: 'All levels',
    projectsPerPage: 'Projects per page',
    pageCount: '{start}–{end} of {count} projects',
    sortScoreLoading: 'Loading scores to finish sorting…',
    categoryJump: 'Jump to subcategory',
    legacyCategoryNotice: 'This is a legacy category URL. Results are aggregated using the new taxonomy.',
    createdBy: 'Long-term curated by Jimmy Song',
    scopeStatement: 'AI Native Landscape is a long-term curated ecosystem map for AI Native systems.',
    authorityStatement: 'Focused on agents, MCP, context engineering, RAG, runtimes, infrastructure, and AI native tooling.',
    whatIsTitle: 'What This Site Is',
    whatIsBody: 'AI Native Landscape is a long-term curated ecosystem map for AI Native systems, built to help developers understand the AI Native stack and discover projects worth tracking.',
    whatNotTitle: 'What This Site Is Not',
    whatNotBody: 'It is not an AI news site, an AI tools directory, a product leaderboard, or a foundation-model catalog.',
    whyTrustTitle: 'Why You Can Trust It',
    whyTrustBody: 'Every project requires a verifiable repository and bilingual metadata, with exportable data, transparent scoring dimensions, and ongoing manual curation.',
    howToUseTitle: 'How To Navigate',
    howToUseStep1: 'Start with search, sort, and filters to narrow down candidate projects.',
    howToUseStep2: 'Use category browsing to understand the AI Native stack and adjacent tooling.',
    howToUseStep3: 'Open project details to inspect score, status, and supporting signals.',
    methodologyTitle: 'Methodology & Inclusion Standards',
    methodologyDescription: 'AI Native Landscape uses a 4-dimension scoring model with strict inclusion criteria to ensure data is verifiable and traceable.',
    methodologyPageTitle: 'Methodology & Inclusion Standards',
    methodologyPageDescription: 'Learn about the scoring methodology, inclusion criteria, and reference status model in AI Native Landscape.',
    scoringModel: 'Scoring Dimensions',
    scoringModelDescription: 'Overall health is scored 0-100, calculated as a weighted sum of the following dimensions.',
    activity: 'Activity',
    activityDescription: 'Measures recent development momentum — commit frequency, issue response time, and release cadence. Higher activity indicates continuous iteration.',
    community: 'Community',
    communityDescription: 'Evaluates contributor count, PR merge speed, discussion volume, and ecosystem plugins/tools. Reflects community vitality.',
    quality: 'Impact',
    qualityDescription: 'Assesses GitHub stars, forks, dependency graph, and external references. Measures real-world adoption and influence.',
    sustainability: 'Sustainability',
    sustainabilityDescription: 'Analyzes maintenance history, core team stability, commercial backing, and long-term roadmap. Judges whether a project can sustain healthy growth.',
    curationStandards: 'Inclusion Standards',
    curationStandardsDescription: 'A new submission must meet every requirement below before a maintainer reviews it. Each submission is checked against them automatically.',
    curationRule1: 'A public GitHub repository that is not a fork and is not archived.',
    curationRule2: 'An open source license that GitHub can detect.',
    curationRule3: `At least ${INCLUSION.minStars} GitHub stars.`,
    curationRule4: `The repository is at least ${INCLUSION.minAgeDays} days old and has a commit in the last ${INCLUSION.maxInactiveDays} days.`,
    curationRule5: 'A software project, not an awesome list, prompt collection, documentation-only repository, or landing page.',
    curationRule6: 'Not already listed, and it fits an existing subcategory.',
    curationNote: 'Meeting these requirements makes a project eligible for review; it does not guarantee a listing. Maintainers also weigh how relevant the project is to AI Native systems and whether it stands apart in a crowded category. Maintainers may make an exception for a new project from an established organization. Projects listed before these requirements took effect remain listed. If a project falls short now, comment /recheck on the original issue once it qualifies.',
    projectLevels: 'Project Levels',
    projectLevelsDescription: 'Every project has a level: Mature, Growing, or Emerging. Nobody assigns a level by hand and there are no featured projects; it is computed entirely from public data. A level measures project health. The overall health score carries the most weight, and the other dimensions confirm that the score rests on real contributors, ongoing development, and some history. Star count, foundation membership, and vendor neutrality play no part. This site is not affiliated with any foundation, and a level is not a certification or endorsement by any organization.',
    levelDimensionsTitle: 'Dimensions',
    levelDimensionsDescription: 'There are {count} dimensions and {max} points in total. Each dimension scores the highest tier it meets, or 0 if it meets none.',
    levelDimension: 'Dimension',
    levelScoring: 'Scoring',
    levelPointsLabel: '{points} pts',
    levelDimensions: {
      health: { name: 'Community health', description: 'The overall health score from the scoring model, which combines activity, community, impact, and sustainability. This dimension carries the most weight.' },
      contributors: { name: 'Contributor base', description: 'How many people have contributed code, which shows whether the project depends on a few individuals.' },
      activity: { name: 'Sustained activity', description: 'Commits over the last year and how recent the latest commit is.' },
      trackRecord: { name: 'Track record', description: 'How long the repository has existed, which shows whether the project has stood the test of time.' },
    },
    levelRulesTitle: 'Levels',
    levelRule: {
      mature: '{min} points in total, which means full marks on every dimension.',
      growing: 'At least {min} points in total, with {required}.',
      emerging: 'Projects that meet the inclusion standards but not the Growing level, including new and early-stage projects.',
    },
    levelRequiredPoints: 'at least {points} for {dimension}',
    levelDescriptions: {
      mature: 'A healthy community, many contributors, sustained activity, and a proven track record.',
      growing: 'An established community and development pace, with gaps on some dimensions.',
      emerging: 'Still early, or currently short on community and activity signals.',
    },
    levelNotesTitle: 'Rules',
    levelNote1: 'The data is the GitHub metrics collected by the scoring service, synced weekly into data/signals.json in the repository. Level changes are recorded publicly in a pull request.',
    levelNote2: 'Maintainers cannot adjust the level of an individual project, only the standard that applies to every project. When a project\'s data changes, its level moves up or down automatically.',
    levelNote3: 'The default order in the landscape and in each category is level, then total points, then health score, then name. Mature projects are shown with larger logos in the landscape.',
    levelSyncedAt: 'Current levels are based on data from {date}.',
    levelBreakdown: '{level} · {total}/{max} points',
    howToSubmit: 'How to Submit a Project',
    howToSubmitDescription: 'If you find an open source AI project worth including, follow these steps.',
    submitStep1: 'Confirm the project is not already listed (use the search function).',
    submitStep2: 'Click "Submit Project" and fill in the GitHub issue form with project details.',
    submitStep3: 'An automated check replies on the issue with the result. Eligible projects are then reviewed and added by a maintainer.',
    howToUpdate: 'How to Update a Project',
    howToUpdateDescription: 'To update project information (category changes, URL changes, etc.), follow these steps.',
    updateStep1: 'Edit the YAML file under data/projects/ via a GitHub Pull Request.',
    updateStep2: 'Run npm run validate before submitting to ensure correct data format.',
    updateStep3: 'Changes take effect after maintainer review and approval.',
    howToRemove: 'When Projects Are Removed',
    howToRemoveDescription: 'Projects that are no longer maintained are removed from the landscape and recorded on the Tomb page. A project may be removed for the following reasons.',
    removeReason1: 'The project repository has been archived or deleted.',
    removeReason2: 'No commits or releases for 6+ consecutive months.',
    removeReason3: 'The project has explicitly announced end-of-life or recommends migration.',
    removeReason4: 'Removals go through a pull request reviewed by a maintainer. A project that becomes maintained again can be resubmitted.',
    scoringRange: 'Score Labels',
    scoreRange90: 'Must Watch',
    scoreRange90Desc: 'Overall score ≥ 90 — outstanding performance across all dimensions.',
    scoreRange80: 'Strong Recommendation',
    scoreRange80Desc: 'Overall score ≥ 80 — mature project with active community.',
    scoreRange70: 'Worth Trying',
    scoreRange70Desc: 'Overall score ≥ 70 — promising project with room to grow.',
    scoreRange60: 'Monitor Progress',
    scoreRange60Desc: 'Overall score ≥ 60 — early stage or showing volatility.',
    scoreRangeBelow: 'Explore Carefully',
    scoreRangeBelowDesc: 'Overall score < 60 — thorough testing recommended before adoption.',
    aboutPageTitle: 'About AI Native Landscape',
    aboutPageDescription: 'AI Native Landscape is a long-term curated ecosystem map for AI Native systems.',
    aboutHeroTitle: 'About AI Native Landscape',
    aboutHeroDescription: 'AI Native Landscape is a long-term curated ecosystem map focused on helping developers understand the AI Native stack and discover projects worth tracking.',
    aboutFocusTitle: 'What We Track',
    aboutFocusItems: ['Agents', 'MCP', 'Context Engineering', 'RAG', 'AI Runtime', 'AI Infrastructure', 'AI Native Tooling'],
    aboutExcludeTitle: 'What We Do Not Track',
    aboutExcludeItems: ['Closed-source products', 'Foundation models by themselves', 'Pure academic papers'],
    aboutGoalTitle: 'Goal',
    aboutGoalBody: 'Help developers understand the AI Native stack and discover projects worth tracking.',
    aboutTrustItems: ['Only verifiable open-source repositories with baseline metadata are included', 'Bilingual descriptions, taxonomy, and structured exports improve discoverability', 'Scoring methodology and maintenance standards are transparent', 'Projects are continuously curated rather than dumped into a static directory'],
    aboutJimmyTitle: 'About Jimmy Song',
    aboutJimmyRoles: ['Author of Kubernetes Handbook', 'CNCF Ambassador', 'AI Infrastructure Practitioner', 'Founder of Cloud Native Community China'],
    aboutJimmyDescription: 'Jimmy Song is a long-time practitioner in cloud native, platform engineering, and AI infrastructure, and the curator behind AI Native Landscape. The project extends his long-term approach to open ecosystem curation with structured data, explicit taxonomy, and verifiable signals for developers tracking a fast-moving AI Native stack.',
    aboutCtaMethodology: 'View Methodology',
    aboutCtaSubmit: 'Submit a Project',
    footerTitle: 'AI Native Landscape',
    footerDescription: 'Ecosystem map for AI Native tools, platforms, and infrastructure.',
    footerCuratedBy: 'Curated by Jimmy Song',
    footerResources: 'Resources',
    footerCommunity: 'Community',
    footerBlog: 'Blog',
    footerBook: 'Books',
    footerMethodology: 'Methodology',
    footerSubmit: 'Submit Project',
    footerLandscape: 'Landscape',
    footerCategories: 'Categories',
    footerAbout: 'About',
    footerMainSite: 'jimmysong.io',
    viewGrid: 'Grid',
    viewHeatmap: 'Heatmap',
    heatmapTitle: 'Project Landscape',
    heatmapSubtitle: 'Project distribution by category × score tier',
    starCta: 'Follow on GitHub',
    starCtaRepo: 'rootsongjc/ai-native-landscape',
    share: 'Share',
    shareCard: 'Share Card',
    shareCardTitle: 'Share This Project',
    downloadPng: 'Download PNG',
    copyLink: 'Copy Link',
    linkCopied: 'Link Copied',
    generating: 'Generating...',
    relatedProjects: 'Related Projects',
  },
};

function stripLanguagePrefix(path) {
  const normalized = path || '/';
  return normalized
    .replace(/^\/en(?=\/|$)/, '')
    .replace(/^\/zh(?=\/|$)/, '') || '/';
}

export function ui(lang = 'en') {
  return UI[lang] || UI.en;
}

export function localizedPath(path, lang = 'en') {
  const normalized = stripLanguagePrefix(path);
  if (lang === 'zh') {
    if (normalized === '/') return '/zh/';
    return `/zh${normalized}`;
  }
  return normalized;
}

export function alternatePath(path, lang = 'en') {
  const normalized = stripLanguagePrefix(path);
  return lang === 'zh' ? normalized : localizedPath(normalized, 'zh');
}

export function getLandscape() {
  if (!_landscapeIndexCache) _landscapeIndexCache = buildLandscapeIndex();
  return _landscapeIndexCache;
}

export function getProjects() {
  if (!_projectsCache) _projectsCache = loadProjects();
  return _projectsCache;
}

export function getAuthors() {
  if (!_authorsCache) _authorsCache = buildAuthors(getProjects());
  return _authorsCache;
}

export function getProjectAuthor(project) {
  const key = projectAuthorKey(project);
  return key ? getAuthors().find((author) => author.key === key) : undefined;
}

export function getCategories() {
  if (!_categoriesCache) _categoriesCache = loadCategories();
  return _categoriesCache;
}

export function getTaxonomy() {
  if (!_taxonomyCache) _taxonomyCache = loadTaxonomy();
  return _taxonomyCache;
}

export function getCategoryByKey(key) {
  const taxonomy = getTaxonomy();
  return taxonomy.categoryMap.get(key);
}

export function getSubCategoryByKey(key) {
  const taxonomy = getTaxonomy();
  return taxonomy.subCategoryMap.get(key);
}

export function legacyCategoryTargets(key) {
  const taxonomy = getTaxonomy();
  return taxonomy.legacyAliases[key] || [];
}

export function categoryName(category, lang = 'en') {
  return category?.name?.[lang] || category?.name?.en || category?.key || 'Unknown';
}

export function categoryDescription(category, lang = 'en') {
  return category?.description?.[lang] || category?.description?.en || '';
}

export function subCategoryName(value, lang = 'en') {
  const subCategory = getSubCategoryByKey(value);
  return subCategory?.name?.[lang] || subCategory?.name?.en || value;
}

export function projectDescription(project, lang = 'en') {
  return project.description?.[lang] || project.description?.en || project.description?.zh || '';
}

export function projectContent(project, lang = 'en') {
  return project.content?.[lang] || project.content?.en || project.content?.zh || projectDescription(project, lang);
}

export function githubAvatarUrl(project, size = 96) {
  const owner = project.repoSlug?.split('/')[0];
  return owner ? `https://github.com/${encodeURIComponent(owner)}.png?size=${size}` : '';
}

export function projectIconUrl(project, size = 96) {
  const githubAvatar = githubAvatarUrl(project, size);
  if (githubAvatar) return githubAvatar;
  if (project.homepage) {
    return `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(project.homepage)}&sz=${size}`;
  }
  return '';
}

export function markdownToHtml(markdown) {
  const key = markdown || '';
  if (_markdownCache.has(key)) return _markdownCache.get(key);
  const html = marked.parse(key);
  _markdownCache.set(key, html);
  return html;
}

export function scoreLabel(scorePercent, lang = 'en') {
  if (!Number.isFinite(scorePercent)) return ui(lang).scoreLoading;
  const labels = ui(lang).scoreLabels;
  if (scorePercent >= 90) return labels.mustWatch;
  if (scorePercent >= 80) return labels.strongRecommendation;
  if (scorePercent >= 70) return labels.worthTrying;
  if (scorePercent >= 60) return labels.monitorProgress;
  return labels.exploreCarefully;
}

export function scoreTier(scorePercent) {
  if (!Number.isFinite(scorePercent)) return 'loading';
  if (scorePercent >= 90) return 'tier90';
  if (scorePercent >= 80) return 'tier80';
  if (scorePercent >= 70) return 'tier70';
  if (scorePercent >= 60) return 'tier60';
  return 'tierBelow';
}

export const SCORE_TIERS = [
  { key: 'tier90', min: 90, color: '#22c55e', order: 0 },
  { key: 'tier80', min: 80, color: '#84cc16', order: 1 },
  { key: 'tier70', min: 70, color: '#eab308', order: 2 },
  { key: 'tier60', min: 60, color: '#f97316', order: 3 },
  { key: 'tierBelow', min: 0, color: '#ef4444', order: 4 },
];

function formatStatusFallback(status, lang = 'en') {
  const normalized = String(status || '').trim();
  if (!normalized) return ui(lang).unknown;
  const words = normalized
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (lang === 'zh') return normalized;

  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function levelLabel(level, lang = 'en') {
  return ui(lang).levels[level] || level;
}

// "Mature · 9/10 points — Community health 2 · Contributor base 2 · …"
export function levelBreakdown(project, lang = 'en') {
  const copy = ui(lang);
  const summary = copy.levelBreakdown
    .replace('{level}', levelLabel(project.level, lang))
    .replace('{total}', project.levelTotal)
    .replace('{max}', MAX_POINTS);
  const parts = DIMENSIONS.map(({ key }) => `${copy.levelDimensions[key].name} ${project.levelPoints[key]}`);
  return `${summary} — ${parts.join(' · ')}`;
}

export function levelsSyncedAt() {
  return loadSignals().syncedAt;
}

export function statusLabel(status, lang = 'en') {
  return ui(lang).statuses[status] || formatStatusFallback(status, lang);
}
