// Labels and number formats that every edition of the report shares. What a given year says
// about its data lives in data/annual-reports/<year>.copy.mjs.
export function formatters(lang) {
  const zh = lang === 'zh';
  const locale = zh ? 'zh-CN' : 'en-US';
  const trim = (value, digits) => String(Number(value.toFixed(digits)));
  return {
    int: (value) => Math.round(value).toLocaleString(locale),
    big: (value) => {
      if (zh) return value >= 1e8 ? `${trim(value / 1e8, 2)} 亿` : value >= 1e6 ? `${Math.round(value / 1e4)} 万` : value >= 1e4 ? `${trim(value / 1e4, 1)} 万` : Math.round(value).toLocaleString(locale);
      return value >= 1e6 ? `${trim(value / 1e6, value >= 1e7 ? 1 : 2)}M` : value >= 1e4 ? `${Math.round(value / 1e3)}k` : Math.round(value).toLocaleString(locale);
    },
    pct: (value, digits = 0) => `${(value * 100).toFixed(digits)}%`,
    times: (value) => `${value >= 10 ? Math.round(value) : value.toFixed(value < 1 ? 2 : 1)}${zh ? ' 倍' : '×'}`,
    hours: (value) => value >= 48 ? `${trim(value / 24, 1)}${zh ? ' 天' : ' d'}` : `${trim(value, value < 10 ? 1 : 0)}${zh ? ' 小时' : ' h'}`,
    month: (index) => zh ? `${index + 1} 月` : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index],
  };
}

export const REPORT_UI = {
  zh: {
    reportName: '年度报告', all: '全部领域', lens: '按领域查看', chapters: '章节', download: '下载 PDF', start: '开始阅读', openData: '下载数据',
    projects: '个项目', projectCount: '项目数', stars: 'Stars', commitsWord: '提交', perMonth: '次提交', createdIn: '创建于', earlier: '及更早', other: '其他',
    comparable: '可比项目', median: '中位数', fewer: '提交减少', more: '提交增加', lastYear: '相当于去年的', tools: '抽样中留下署名的工具', agentTop: 'AI 署名占比最高的项目',
    anyFile: '至少有一种', eraBefore: (year) => `${year} 及更早`, domain: '领域', language: '主语言', ofNewProjects: '按项目创建年份看主语言构成', byDomain: '各领域的主语言（项目数）',
    connections: '条集成关系', tick: '每一格是一个与它相连的项目', soloShare: '单个账号贡献四分之三以上提交的项目占比', medianStars: '领域 Stars 中位数', soloTop: '依赖单个账号的高 Stars 项目', oneAccount: '来自同一账号',
    rank: '名次', project: '项目', trend: '每月提交', showMore: '显示更多', showLess: '收起', noMatch: '没有符合条件的项目。换一个领域或清空搜索。', search: '查找项目', horizontal: '横轴', vertical: '纵轴', shown: (n) => `图中 ${n} 个项目`,
    cooled: '提交降幅最大的老项目', left: '离开收录名单', outcomes: { archived: '仓库已归档', gone: '仓库不可访问', removed: '因其他原因移除' }, silent: '第四季度没有提交', tomb: '查看项目墓地',
    baseline: '今年基线', viewProject: '查看项目', pin: '点击固定', year: '年', dataError: '交互数据没有加载成功，图表仍可阅读。刷新页面可重试。',
    measures: { stars: 'Stars', starsPerDay: '日均新增 Stars', commits: '全年提交', growth: '提交同比', merged: '合并的 PR', contributors: '贡献者', ageDays: '项目年龄（年）', health: '健康度', aiShare: 'AI 署名占比', topAuthorShare: '最大贡献账号占比', connections: '集成关系', mergeHours: 'PR 合并耗时（小时）' },
  },
  en: {
    reportName: 'Annual Report', all: 'All fields', lens: 'View by field', chapters: 'Chapters', download: 'Download PDF', start: 'Start reading', openData: 'Download the data',
    projects: 'projects', projectCount: 'Projects', stars: 'Stars', commitsWord: 'Commits', perMonth: 'commits', createdIn: 'Created in', earlier: 'and earlier', other: 'Other',
    comparable: 'comparable projects', median: 'Median', fewer: 'Fewer commits', more: 'More commits', lastYear: 'Compared with last year:', tools: 'Tools that left a signature in the sample', agentTop: 'Projects with the highest signed share',
    anyFile: 'At least one', eraBefore: (year) => `${year} and earlier`, domain: 'Field', language: 'Main language', ofNewProjects: 'Main language by the year a project was created', byDomain: 'Main language in each field (projects)',
    connections: 'integrations', tick: 'Each mark is one connected project', soloShare: 'Projects where one account made three quarters of the commits', medianStars: 'Median stars in the field', soloTop: 'Most-starred projects that lean on one account', oneAccount: 'from one account',
    rank: 'Rank', project: 'Project', trend: 'Commits by month', showMore: 'Show more', showLess: 'Show fewer', noMatch: 'No project matches. Choose another field or clear the search.', search: 'Find a project', horizontal: 'Horizontal', vertical: 'Vertical', shown: (n) => `${n} projects shown`,
    cooled: 'Established projects with the steepest drop in commits', left: 'left the catalog', outcomes: { archived: 'repository archived', gone: 'repository unavailable', removed: 'removed for other reasons' }, silent: 'had no commits in the last quarter', tomb: 'Visit the Tomb',
    baseline: 'This year', viewProject: 'View project', pin: 'Click to pin', year: 'years', dataError: 'The interactive data did not load. The charts are still readable; refresh to try again.',
    measures: { stars: 'Stars', starsPerDay: 'Stars per day', commits: 'Commits this year', growth: 'Commits vs last year', merged: 'Merged PRs', contributors: 'Contributors', ageDays: 'Age (years)', health: 'Health score', aiShare: 'AI-signed share', topAuthorShare: 'Largest account share', connections: 'Integrations', mergeHours: 'Hours to merge a PR' },
  },
};

export function formatMeasure(key, value, f) {
  if (!Number.isFinite(value)) return '–';
  if (key === 'growth') return f.times(value);
  if (key === 'aiShare' || key === 'topAuthorShare') return f.pct(value);
  if (key === 'health') return value.toFixed(1);
  if (key === 'ageDays') return String(Number(value.toFixed(value < 1 ? 2 : value < 10 ? 1 : 0)));
  if (key === 'mergeHours' || key === 'starsPerDay') return value < 10 ? String(Number(value.toFixed(value < 1 ? 2 : 1))) : f.int(value);
  return f.int(value);
}
