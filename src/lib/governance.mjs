export const AFFILIATION_TYPES = ['hosted', 'fiscal', 'support', 'announced'];
export const TECHNICAL_TYPES = ['committee', 'maintainer-led', 'vendor-led'];
export const FOUNDATION_STAGES = ['sandbox', 'incubating', 'graduated'];

export const LINUX_FOUNDATION = 'linux-foundation';
const LINUX_FAMILY = 'linux-family';
export const SPECIAL_GOVERNANCE_FILTERS = ['hosted', 'donated', 'independent', 'fiscal', 'support', 'announced', 'unverified'];

const COPY = {
  en: {
    title: 'Foundation & governance',
    foundationFilter: 'Foundation & governance',
    technicalFilter: 'Technical governance',
    all: 'All foundation affiliations',
    allTechnical: 'All governance models',
    unverifiedTechnical: 'Technical governance not yet verified',
    filterGroups: { organizations: 'By organization', types: 'By relationship' },
    filters: {
      hosted: 'Foundation-hosted',
      donated: 'Publicly documented donation',
      independent: 'Independent foundation–hosted',
      fiscal: 'Fiscal sponsorship',
      support: 'Foundation support',
      announced: 'Announced, not yet hosted',
      unverified: 'Affiliation not yet verified',
    },
    includeLinuxFamily: 'Include Linux Foundation initiatives',
    matches: '{count} matching projects',
    empty: 'No projects match the selected filters.',
    affiliationTitle: 'Foundation affiliation',
    technicalTitle: 'Technical governance',
    affiliationTypes: {
      hosted: 'Foundation-hosted', fiscal: 'Fiscal sponsor', support: 'Foundation support', announced: 'Announced, not yet hosted',
    },
    stages: { sandbox: 'Sandbox', incubating: 'Incubating', graduated: 'Graduated' },
    technicalTypes: { committee: 'Committee-led', 'maintainer-led': 'Maintainer-led', 'vendor-led': 'Company-led' },
    badgeTypes: { fiscal: 'fiscal', support: 'support', announced: 'announced' },
    donation: 'Donation announcement',
    independent: 'Independent project foundation',
    affiliationUnknown: 'The catalog has not verified a foundation affiliation for this project. This does not mean it has none.',
    technicalUnknown: 'The catalog has not verified who makes technical decisions for this project.',
    disclaimer: 'Foundation affiliation and technical governance are separate. Neither is a neutrality rating or part of the project’s score or level.',
    source: 'Official source', verified: 'Verified',
  },
  zh: {
    title: '基金会与治理',
    foundationFilter: '基金会与治理',
    technicalFilter: '技术治理',
    all: '全部基金会归属',
    allTechnical: '全部治理模式',
    unverifiedTechnical: '技术治理待核实',
    filterGroups: { organizations: '按组织', types: '按关系类型' },
    filters: { hosted: '基金会托管', donated: '有公开捐赠记录', independent: '独立基金会托管', fiscal: '财政托管', support: '基金会支持', announced: '已公告，尚未正式托管', unverified: '基金会关系待核实' },
    includeLinuxFamily: '包含 Linux 基金会旗下组织',
    matches: '匹配 {count} 个项目',
    empty: '没有项目符合所选筛选条件。',
    affiliationTitle: '基金会归属',
    technicalTitle: '技术治理',
    affiliationTypes: { hosted: '基金会托管', fiscal: '财政托管', support: '基金会支持', announced: '已公告，尚未正式托管' },
    stages: { sandbox: '沙箱', incubating: '孵化', graduated: '毕业' },
    technicalTypes: { committee: '委员会治理', 'maintainer-led': '维护者主导', 'vendor-led': '公司主导' },
    badgeTypes: { fiscal: '财政托管', support: '支持', announced: '拟加入' },
    donation: '捐赠公告',
    independent: '项目独立基金会',
    affiliationUnknown: '本站尚未核实此项目的基金会归属，不代表它没有基金会。',
    technicalUnknown: '本站尚未核实此项目由谁作出技术决策。',
    disclaimer: '基金会归属与技术治理是两回事。这些信息不评定项目是否中立，也不计入本站评分或项目等级。',
    source: '官方来源', verified: '核验于',
  },
};

export const governanceCopy = lang => COPY[lang === 'zh' ? 'zh' : 'en'];

export function projectGovernance(data, slug) {
  return Object.hasOwn(data.projects, slug) ? data.projects[slug] : {};
}

export function governanceBadges(data, slug, lang) {
  const copy = governanceCopy(lang);
  const { affiliations = [], technical } = projectGovernance(data, slug);
  const badges = affiliations.map(affiliation => {
    const organization = data.organizations[affiliation.organization];
    const name = organization.name[lang];
    const suffix = copy.badgeTypes[affiliation.type];
    const label = organization.short || name;
    return {
      text: suffix ? `${label} · ${suffix}` : label,
      title: [name, copy.affiliationTypes[affiliation.type], affiliation.donation && copy.filters.donated].filter(Boolean).join(' · '),
      type: 'affiliation',
    };
  });
  if (technical) badges.push({ text: copy.technicalTypes[technical.type], title: copy.technicalTitle, type: 'technical' });
  return badges;
}

function isLinuxInitiative(organizations, id) {
  const seen = new Set([id]);
  let parent = organizations[id]?.parent;
  while (parent && !seen.has(parent)) {
    if (parent === LINUX_FOUNDATION) return true;
    seen.add(parent);
    parent = organizations[parent]?.parent;
  }
  return false;
}

// Send IDs only to the homepage script; the evidence stays on the detail page.
export function governanceFilterIndex({ organizations, projects }) {
  return Object.fromEntries(Object.entries(projects).flatMap(([slug, project]) => {
    const keys = new Set();
    for (const { organization, type, donation } of project.affiliations || []) {
      keys.add(type);
      if (type === 'announced') continue;
      keys.add(organization);
      if (donation) keys.add('donated');
      if (type === 'hosted' && organizations[organization].independent) keys.add('independent');
      if (isLinuxInitiative(organizations, organization)) keys.add(LINUX_FAMILY);
    }
    const technical = project.technical?.type;
    return keys.size || technical ? [[slug, { affiliations: [...keys], ...(technical && { technical }) }]] : [];
  }));
}

export function matchesGovernance(index, slug, { foundation, technical, includeLinuxFamily }) {
  const entry = Object.hasOwn(index, slug) ? index[slug] : null;
  if (technical && (entry?.technical || 'unverified') !== technical) return false;
  if (!foundation) return true;
  const keys = entry?.affiliations || [];
  if (foundation === 'unverified') return keys.length === 0;
  if (foundation === LINUX_FOUNDATION && includeLinuxFamily && keys.includes(LINUX_FAMILY)) return true;
  return keys.includes(foundation);
}
