// Derives every figure of an annual report from its snapshot. The web page, the PDF layout and
// the published copy all read the same result, so a number cannot differ between them.
import { CODING_AGENTS, AGENT_FILES } from './annual-report-signals.mjs';

export const sum = (values) => values.reduce((total, value) => total + (value || 0), 0);
export const share = (part, whole) => (whole ? part / whole : 0);
export const mean = (values) => (values.length ? sum(values) / values.length : 0);
export const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : 0;
};
const top = (items, value, count) => [...items].filter((item) => Number.isFinite(value(item))).sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name)).slice(0, count);
const tally = (items, key) => {
  const counts = new Map();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) || 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)));
};

const PERMISSIVE = /^(Apache-2\.0|MIT|MIT-0|BSD-.*|ISC|Unlicense|CC0-1\.0|0BSD|PostgreSQL|Zlib|BSL-1\.0)$/;
const COPYLEFT = /^(A?GPL-|LGPL-|MPL-|EPL-|EUPL-)/;
export const licenseGroup = (license) => !license ? 'none' : PERMISSIVE.test(license) ? 'permissive' : COPYLEFT.test(license) ? 'copyleft' : 'custom';

// Fewer commits than this say nothing reliable about a share.
const MIN_MONTH_SAMPLE = 5;
const MIN_YEAR_SAMPLE = 20;
const MIN_PREVIOUS_COMMITS = 200;
// One author behind this share of sampled commits means the project depends on one person.
export const SOLO_SHARE = 0.75;

// The average project's share of signed agent commits in one month. Averaging projects, not
// commits, keeps a handful of extremely busy repositories from deciding the result.
function agentShareByMonth(projects) {
  return Array.from({ length: 12 }, (_, month) => {
    const readable = projects.filter((project) => project.sampled[month] >= MIN_MONTH_SAMPLE);
    return { projects: readable.length, share: mean(readable.map((project) => project.aiCommits[month] / project.sampled[month])) };
  });
}

function groupStats(projects) {
  const previous = projects.filter((project) => project.previousCommits > 0);
  const withSample = projects.filter((project) => project.aiShare !== null);
  return {
    count: projects.length,
    stars: sum(projects.map((project) => project.stars)),
    medianStars: median(projects.map((project) => project.stars)),
    commits: sum(projects.map((project) => project.commitsTotal)),
    monthly: Array.from({ length: 12 }, (_, month) => sum(projects.map((project) => project.commits[month]))),
    growthBase: previous.filter((project) => project.previousCommits >= 50).length,
    medianGrowth: median(previous.filter((project) => project.previousCommits >= 50).map((project) => project.growth)),
    health: mean(projects.map((project) => project.health).filter(Number.isFinite)),
    newcomers: projects.filter((project) => project.newcomer).length,
    aiShare: mean(withSample.map((project) => project.aiShare)),
    agentReady: share(projects.filter((project) => project.agentFiles.length).length, projects.length),
    mergeHours: median(projects.map((project) => project.mergeHours)),
    solo: share(projects.filter((project) => project.topAuthorShare >= SOLO_SHARE).length, projects.filter((project) => project.topAuthorShare !== null).length),
    leader: top(projects, (project) => project.stars, 1)[0],
    busiest: top(projects, (project) => project.commitsTotal, 1)[0],
  };
}

export function deriveReport(snapshot) {
  const { year } = snapshot;
  const yearEnd = Date.UTC(year + 1, 0, 1);
  const collectionDate = Date.parse(snapshot.collectedAt);
  const degrees = snapshot.integrations?.degrees || {};
  const projects = snapshot.projects.map((project) => {
    const sampled = sum(project.sampled);
    const commitsTotal = sum(project.commits);
    return {
      ...project,
      commitsTotal,
      born: Number(project.createdAt.slice(0, 4)),
      newcomer: project.createdAt.startsWith(`${year}-`),
      ageDays: Math.max(1, Math.round((yearEnd - Date.parse(project.createdAt)) / 86400000)),
      starsPerDay: project.stars / Math.max(1, ((Number.isFinite(collectionDate) ? collectionDate : yearEnd) - Date.parse(project.createdAt)) / 86400000),
      growth: project.previousCommits ? commitsTotal / project.previousCommits - 1 : null,
      aiShare: sampled >= MIN_YEAR_SAMPLE ? sum(project.aiCommits) / sampled : null,
      connections: degrees[project.slug] || 0,
    };
  });
  const count = projects.length;
  const newcomers = projects.filter((project) => project.newcomer);
  const established = projects.filter((project) => project.previousCommits >= MIN_PREVIOUS_COMMITS);
  const totalStars = sum(projects.map((project) => project.stars));
  const totalCommits = sum(projects.map((project) => project.commitsTotal));

  const categories = snapshot.taxonomy.categories.map((category) => {
    const own = projects.filter((project) => project.category === category.key);
    return { key: category.key, name: category.name, ...groupStats(own), aiMonthly: agentShareByMonth(own).map((month) => month.share) };
  }).filter((category) => category.count).sort((a, b) => b.count - a.count);
  const subCategories = snapshot.taxonomy.categories.flatMap((category) => category.subCategories.map((sub) => ({
    key: sub.key, name: sub.name, category: category.key,
    ...groupStats(projects.filter((project) => project.subCategory === sub.key && project.category === category.key)),
  }))).filter((sub) => sub.count);

  // Repositories created before the oldest listed year are shown together.
  const firstYear = year - 7;
  const cohorts = Array.from({ length: 8 }, (_, index) => firstYear + index).map((born, index) => {
    const own = projects.filter((project) => index ? project.born === born : project.born <= born);
    const stars = sum(own.map((project) => project.stars));
    const commits = sum(own.map((project) => project.commitsTotal));
    return {
      born, open: index === 0, count: own.length, stars, commits,
      starShare: share(stars, totalStars), countShare: share(own.length, count), commitShare: share(commits, totalCommits),
      agentReady: share(own.filter((project) => project.agentFiles.length).length, own.length),
      byCategory: Object.fromEntries(categories.map(({ key }) => [key, own.filter((project) => project.category === key).length])),
      languages: tally(own.filter((project) => project.language), (project) => project.language),
      languageKnown: own.filter((project) => project.language).length,
    };
  });

  // Early years list few projects, so language shares are read over wider spans.
  const eras = [[0, year - 4], ...[3, 2, 1, 0].map((back) => [year - back, year - back])].map(([from, to]) => {
    const own = projects.filter((project) => project.born >= from && project.born <= to && project.language);
    return { from, to, count: own.length, languages: Object.fromEntries(tally(own, (project) => project.language).map((language) => [language.name, language.count / own.length])) };
  });
  const increases = projects.map((project) => project.commitsTotal - (project.previousCommits || 0)).sort((a, b) => b - a);

  const languages = tally(projects.filter((project) => project.language), (project) => project.language).map((language) => {
    const own = projects.filter((project) => project.language === language.name);
    return {
      ...language,
      share: share(language.count, sum(projects.map((project) => (project.language ? 1 : 0)))),
      stars: sum(own.map((project) => project.stars)),
      newcomers: own.filter((project) => project.newcomer).length,
      presence: projects.filter((project) => project.languages[language.name]).length,
      byCategory: Object.fromEntries(categories.map(({ key }) => [key, own.filter((project) => project.category === key).length])),
    };
  });

  const aiMonthly = agentShareByMonth(projects);
  const sampledCommits = sum(projects.map((project) => sum(project.sampled)));
  const signedCommits = sum(projects.map((project) => sum(project.aiCommits)));
  const withSample = projects.filter((project) => project.aiShare !== null);
  const agents = CODING_AGENTS.map(({ key, name }) => ({
    key, name,
    commits: sum(projects.map((project) => project.agents[key])),
    projects: projects.filter((project) => project.agents[key]).length,
  })).sort((a, b) => (a.key === 'other') - (b.key === 'other') || b.commits - a.commits);

  const byStars = top(projects, (project) => project.stars, count);
  const byCommits = top(projects, (project) => project.commitsTotal, count);
  const authored = projects.filter((project) => project.topAuthorShare !== null);
  const solo = authored.filter((project) => project.topAuthorShare >= SOLO_SHARE);
  const withIssues = projects.filter((project) => project.issuesOpened >= 20);

  return {
    year,
    period: snapshot.period,
    collectedAt: snapshot.collectedAt,
    samplePerMonth: snapshot.samplePerMonth,
    unavailable: snapshot.unavailable,
    projects,
    totals: {
      projects: count,
      categories: categories.length,
      subCategories: subCategories.length,
      stars: totalStars,
      medianStars: median(projects.map((project) => project.stars)),
      commits: totalCommits,
      previousCommits: sum(projects.map((project) => project.previousCommits)),
      monthlyCommits: Array.from({ length: 12 }, (_, month) => sum(projects.map((project) => project.commits[month]))),
      mergedPullRequests: sum(projects.map((project) => project.mergedPullRequests)),
      issuesOpened: sum(projects.map((project) => project.issuesOpened)),
      issuesClosed: sum(projects.map((project) => project.issuesClosed)),
      releases: sum(projects.map((project) => project.releases)),
      releasesCapped: projects.filter((project) => project.releasesCapped).length,
      levels: Object.fromEntries(tally(projects, (project) => project.level).map(({ name, count: value }) => [name, value])),
    },
    newcomers: {
      count: newcomers.length,
      countShare: share(newcomers.length, count),
      stars: sum(newcomers.map((project) => project.stars)),
      starShare: share(sum(newcomers.map((project) => project.stars)), totalStars),
      commitShare: share(sum(newcomers.map((project) => project.commitsTotal)), totalCommits),
      inTop20: byStars.slice(0, 20).filter((project) => project.newcomer).length,
      medianStars: median(newcomers.map((project) => project.stars)),
      monthly: Array.from({ length: 12 }, (_, month) => newcomers.filter((project) => Number(project.createdAt.slice(5, 7)) === month + 1).length),
      userOwned: share(newcomers.filter((project) => project.owner === 'user').length, newcomers.length),
      top: top(newcomers, (project) => project.stars, 15),
    },
    cohorts,
    categories,
    subCategories,
    languages,
    eras,
    ai: {
      monthly: aiMonthly,
      sampledCommits,
      signedCommits,
      averageShare: mean(withSample.map((project) => project.aiShare)),
      projectsWithAny: projects.filter((project) => sum(project.aiCommits) > 0).length,
      projectsMajority: withSample.filter((project) => project.aiShare > 0.5).length,
      sampledProjects: withSample.length,
      agents,
      top: top(withSample.filter((project) => project.commitsTotal >= 300), (project) => project.aiShare, 12),
    },
    agentFiles: {
      any: projects.filter((project) => project.agentFiles.length).length,
      anyShare: share(projects.filter((project) => project.agentFiles.length).length, count),
      files: AGENT_FILES.map(({ key, path }) => {
        const own = projects.filter((project) => project.agentFiles.includes(key)).length;
        return { key, path, count: own, share: share(own, count) };
      }).sort((a, b) => b.count - a.count),
    },
    momentum: {
      established: established.length,
      medianGrowth: median(established.map((project) => project.growth)),
      growingCount: established.filter((project) => project.growth > 0).length,
      shrinkingCount: established.filter((project) => project.growth < 0).length,
      topTenOfIncrease: share(sum(increases.slice(0, 10)), sum(increases)),
      accelerating: established.filter((project) => project.growth >= 1).length,
      halved: established.filter((project) => project.growth <= -0.5).length,
      rising: top(established, (project) => project.growth, 12),
      cooling: top(established, (project) => -project.growth, 12),
    },
    concentration: {
      starsTop10: share(sum(byStars.slice(0, 10).map((project) => project.stars)), totalStars),
      starsTopDecile: share(sum(byStars.slice(0, Math.round(count / 10)).map((project) => project.stars)), totalStars),
      commitsTop10: share(sum(byCommits.slice(0, 10).map((project) => project.commitsTotal)), totalCommits),
      commitsTopDecile: share(sum(byCommits.slice(0, Math.round(count / 10)).map((project) => project.commitsTotal)), totalCommits),
      authored: authored.length,
      solo: solo.length,
      soloShare: share(solo.length, authored.length),
      soloTop: top(solo, (project) => project.stars, 10),
      authorBands: [0, 0.25, 0.5, 0.75].map((from) => authored.filter((project) => project.topAuthorShare >= from && (from === 0.75 || project.topAuthorShare < from + 0.25)).length),
    },
    maintenance: {
      closeRate: share(sum(projects.map((project) => project.issuesClosed)), sum(projects.map((project) => project.issuesOpened))),
      fallingBehind: withIssues.filter((project) => project.issuesClosed < project.issuesOpened * 0.5).length,
      withIssues: withIssues.length,
      mergeHours: median(projects.map((project) => project.mergeHours)),
      silent: projects.filter((project) => sum(project.commits.slice(9)) === 0).length,
      departures: snapshot.departures || [],
    },
    licenses: tally(projects, (project) => licenseGroup(project.license)),
    owners: {
      user: projects.filter((project) => project.owner === 'user').length,
      userShare: share(projects.filter((project) => project.owner === 'user').length, count),
      userStarShare: share(sum(projects.filter((project) => project.owner === 'user').map((project) => project.stars)), totalStars),
    },
    hubs: {
      relationships: snapshot.integrations?.relationships || 0,
      top: top(projects.filter((project) => project.connections), (project) => project.connections, 16),
      edges: snapshot.integrations?.edges || [],
    },
    leaders: { stars: byStars, commits: byCommits },
  };
}
