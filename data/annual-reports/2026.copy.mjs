// What the 2026 edition says about its data. Figures are always read from the derived report
// (`r`); the sentences around them are this year's reading and are rewritten every year.
import { median } from '../../src/lib/annual-report.mjs';

const find = (items, key) => items.find((item) => item.key === key);

export default function copy(r, f, lang) {
  const { totals, newcomers, momentum, ai, agentFiles, concentration, maintenance, owners, hubs } = r;
  const peak = ai.monthly.reduce((best, month, index) => (month.share > ai.monthly[best].share ? index : best), 0);
  const language = (name) => r.languages.find((item) => item.name === name);
  const era = (name, back = 0) => r.eras.at(-1 - back).languages[name] || 0;
  const pace = (key) => f.times(1 + find(r.subCategories, key).medianGrowth);
  const field = (key) => find(r.categories, key);
  const agentsMd = find(agentFiles.files, 'agents');
  const older = r.projects.filter((project) => project.born <= r.year - 4);
  const olderReady = older.filter((project) => project.agentFiles.length).length / older.length;
  const signed = ai.agents.reduce((total, agent) => total + agent.commits, 0);
  const archived = maintenance.departures.filter((item) => item.outcome === 'archived').length;
  const yearly = f.times(totals.commits / totals.previousCommits);
  const withinYear = f.times(totals.monthlyCommits[11] / totals.monthlyCommits[0]);
  const shrinking = momentum.shrinkingCount;
  const [first, second, third] = hubs.top;
  const commitsWhere = (test) => median(r.projects.filter(test).map((project) => project.commitsTotal));
  const byAge = { young: commitsWhere((project) => project.born === r.year), older: commitsWhere((project) => project.born < r.year) };

  if (lang === 'zh') return {
    title: `AI 原生生态 ${r.year}`,
    thesis: '软件开始写给智能体看，也开始由智能体来写。',
    description: `${r.year} 年，我们逐一读取了 ${totals.projects} 个 AI 原生开源项目的公开记录：谁在加速，谁在退场，重心往哪里移动。`,
    terrain: `山形由数据生成。横轴是 ${totals.projects} 个项目，按领域聚成八座山；每一层是一个月，最前面是 1 月，最远处是 12 月；高度是当月提交量，为了让小项目也看得见，高度经过压缩，不是等比例。山顶标的是该项目提交最多的一个月。`,
    surge: {
      nav: '加速', title: `提交量涨到 ${yearly}，中位项目只快了 ${f.pct(momentum.medianGrowth)}`,
      body: [`${totals.projects} 个项目在 ${r.year} 年合计提交 ${f.big(totals.commits)}次，前一年是 ${f.big(totals.previousCommits)}次。年内也在提速：12 月的提交量是 1 月的 ${withinYear}。`,
        `速度集中在少数项目身上。净增量的 ${f.pct(momentum.topTenOfIncrease)} 来自 10 个项目；${momentum.established} 个可比老项目里，有 ${shrinking} 个的提交反而少了。总量翻了近三倍，不等于每个项目都在加速。`],
      histogram: `${momentum.established} 个老项目的提交同比`,
      note: `可比老项目指前一年提交不少于 200 次的项目。本站收录时会考虑热度，所以总量增幅会高于开源世界的整体水平。`,
    },
    newcomers: {
      nav: '新生', title: `今年才出生的项目，拿走了 ${f.pct(newcomers.starShare)} 的 Stars`,
      body: [`${newcomers.count} 个项目创建于 ${r.year} 年，占收录数的 ${f.pct(newcomers.countShare)}。Stars 前 20 名里，它们占了 ${newcomers.inTop20} 席。`,
        `它们也更像个人作品：${f.pct(newcomers.userOwned)} 由个人账号发布，全部项目的平均水平是 ${f.pct(owners.userShare)}。关注来得太快，Stars 越来越适合回答“有多少人看见”，不适合回答“能不能用三年”。`],
      timeline: '每一根是一个今年创建的项目，高度是它现在的 Stars',
      note: '下半年的新项目看起来更少，主要因为收录有滞后，不代表新项目在减少。',
    },
    authorship: {
      nav: '署名', title: 'AI 开始在提交记录里署名',
      body: [`平均每个项目带 AI 署名的提交，从 1 月的 ${f.pct(ai.monthly[0].share)} 升到 ${peak + 1} 月的 ${f.pct(ai.monthly[peak].share)}，12 月是 ${f.pct(ai.monthly[11].share)}。${f.pct(ai.projectsWithAny / totals.projects)} 的项目在抽样里至少出现过一次。`,
        `这是下限。不少工具默认不署名，开发者也可以关掉它，真实比例应当更高。有 ${ai.projectsMajority} 个项目，超过一半的抽样提交带着 AI 署名。`],
      chart: '平均每个项目带 AI 署名的提交占比', tools: `AI 署名中，${f.pct(ai.agents[0].commits / signed)} 出自 ${ai.agents[0].name}。各工具的默认署名设置不同，这里看到的是谁留下了名字，不是市场份额。`,
      note: `每个项目每月取最后 ${r.samplePerMonth} 次提交，共 ${f.int(ai.sampledCommits)} 次。只认作者、Co-authored-by 与 Assisted-by 这类明确署名。`,
    },
    readers: {
      nav: '读者', title: `${f.pct(agentFiles.anyShare)} 的仓库已经\u200b为智能体备好说明书`,
      body: [`README 写给人看，AGENTS.md 写给智能体看。后者已经出现在 ${f.pct(agentsMd.share)} 的仓库里。`,
        `这不是新项目的专利。${r.year - 4} 年及更早创建的项目里，${f.pct(olderReady)} 也已经补上。对维护者来说，它正在变成和贡献指南一样的基本配置。`],
      note: '统计默认分支根目录下的指令文件与配置目录，不判断内容质量。',
    },
    languages: {
      nav: '语言', title: 'Python 守着存量，Rust 在拿增量',
      body: [`Python 仍是 ${f.pct(language('Python').share)} 项目的主语言，但在今年的新项目里只占 ${f.pct(era('Python'))}。Rust 正好相反：全部项目里占 ${f.pct(language('Rust').share)}，新项目里占 ${f.pct(era('Rust'))}，前一年的新项目里只有 ${f.pct(era('Rust', 1))}。`,
        `TypeScript 在去年的新项目里占到 ${f.pct(era('TypeScript', 1))}，今年回落到 ${f.pct(era('TypeScript'))}。我们的解读是：智能体越来越多地跑在终端、沙箱和网关里，启动快、单文件分发的语言因此占了便宜。`],
      note: '主语言以 GitHub 的判定为准。2022 年及更早的项目合并统计，避免单年样本过小。',
    },
    gravity: {
      nav: '重心', title: '重心在下沉：从聊天界面，到沙箱和网关',
      body: [`沙箱与运行时项目的提交中位数，是前一年的 ${pace('sandboxes-runtimes')}；可观测性是 ${pace('observability-monitoring')}，路由与网关是 ${pace('llm-routing-gateways')}。另一头，聊天界面只有 ${pace('chat-interfaces')}，低代码构建器只剩 ${pace('low-code-builders')}。桌面客户端是例外，达到 ${pace('desktop-clients')}，不过只有 ${find(r.subCategories, 'desktop-clients').growthBase} 个可比项目。`,
        '当智能体要连续工作几个小时，难题就从“怎么对话”变成了“在哪里跑、谁来授权、花了多少钱”。这些都是基础设施的问题。'],
      chart: '各细分方向的提交同比，取项目中位数',
      note: '只列出至少有 5 个可比项目的细分方向。样本少的方向波动更大，括号内是可比项目数。',
    },
    hubs: {
      nav: '枢纽', title: '编程智能体成了被接入最多的平台',
      body: [`本站整理了 ${f.int(hubs.relationships)} 条有文档依据的项目关系。连接最多的是 ${first.name}（${first.connections}）和 ${second.name}（${second.connections}），都超过了 ${third.name}（${third.connections}）。`,
        '新工具要回答的第一道兼容题，正在从“支持哪些模型”变成“支持哪些智能体”。编程智能体正在成为别人要适配的平台。'],
      note: '关系来自各项目的公开文档，由本站审核收录。文档写得越全的项目，越容易被记录到。',
    },
    dependence: {
      nav: '依赖', title: '越热门的领域，越依赖单个账号',
      body: [`${concentration.solo} 个项目的人工提交里，至少四分之三来自同一个账号，占可统计项目的 ${f.pct(concentration.soloShare)}。`,
        `开发者工具链里，这个比例是 ${f.pct(field('coding-devtools').solo)}；平台与基础设施只有 ${f.pct(field('platform-infra').solo)}。基础设施的 Stars 中位数是八个领域里最低的，却最经得起某个人去休假。选型时，这比 Stars 更值得先看。`],
      note: '按抽样提交的作者账号计算，已排除机器人、发布账号与编程智能体。镜像仓库的同步账号可能仍有遗漏。',
    },
    rankings: { nav: '榜单', title: '换一把尺子，就换一份榜单', body: ['Stars、增速、提交量和集成度，各自选出了不同的第一名。选一个指标，看看谁在前面。'] },
    explorer: { nav: '探索', title: '换个坐标，自己找答案', body: [`图中每个点是一个项目。选择横轴和纵轴，按领域筛选，或直接查找你关心的名字。`] },
    departures: {
      nav: '退场', title: '离开的，和停下来的',
      body: [`${maintenance.departures.length} 个项目在 ${r.year} 年离开了收录名单，其中 ${archived} 个仓库已归档。另有 ${maintenance.silent} 个仍在名单里的项目，第四季度没有任何提交。`,
        '停下来不等于失败。有的被后继项目取代，有的团队转向了产品。但对使用者来说，结果是一样的：需要准备迁移了。'],
      note: '提交数只看默认分支。更换默认分支或迁移仓库的项目，可能显示为骤降。',
    },
    watchlist: {
      nav: '明年', title: '五个判断，明年回来核对',
      body: ['以下是基于今年数据的编辑判断，不是统计预测。下一期报告会逐条对照。'],
      items: [
        ['AI 署名的提交会超过四分之一', `全年平均 ${f.pct(ai.averageShare, 1)}`],
        ['AGENTS.md 会覆盖七成以上的仓库', f.pct(agentsMd.share, 1)],
        ['Rust 在新项目里的占比会继续上升', f.pct(era('Rust'), 1)],
        ['沙箱、网关与可观测性仍会比聊天界面增长得快', `${pace('sandboxes-runtimes')}、${pace('llm-routing-gateways')}、${pace('observability-monitoring')}，对 ${pace('chat-interfaces')}`],
        ['今年出生的项目里，至少三成会在明年提交减半', `老项目今年是 ${f.pct(momentum.halved / momentum.established)}`],
      ],
    },
    method: {
      nav: '方法', title: '这份报告是怎么做的',
      items: [
        ['范围', `本站在采集当天收录的 ${totals.projects} 个开源项目（同一 GitHub 仓库只计一次）。收录时间不参与任何排名或计算。`],
        ['目录沿革', '项目资料自 2025 年 7 月起在主站的 AI 资源目录整理。2026 年 5 月，目录迁入 AI Native Landscape 独立站。'],
        ['时间', `提交、合并的 PR、Issue 与发布统计 ${r.period[0]} 至 ${r.period[1]}（UTC）。Stars、Fork 和仓库文件是 ${r.collectedAt} 的读数。`],
        ['来源', 'GitHub 公开接口、本站的健康度评分、本站审核的项目关系与项目墓地。'],
        ['没有包含', '本期未采集 Stars 历史数据，不报告当年新增 Stars。日均 Stars 为截至采集日的生命周期平均值。'],
        ['局限', '收录名单由人工维护，不是全部开源项目的随机样本。提交数受合并方式影响，适合看趋势，不适合比较两个项目谁更努力。'],
      ],
    },
    pdf: {
      contents: '目录', explorer: `每个点是一个项目，大小代表 Stars，越靠左越年轻。今年创建的项目提交中位数是 ${f.int(byAge.young)}，更早的项目是 ${f.int(byAge.older)}，而新项目大多还没过完第一年。收录时偏向活跃的新项目，这会放大差距。`,
      titles: { explorer: `新项目的提交中位数，是老项目的 ${f.times(byAge.young / byAge.older)}` },
      rankings: 'Stars、增速、提交量和日均新增 Stars，各自选出了不同的第一名。',
      back: '在线版支持按领域筛选、切换坐标和查找项目。', byline: '宋净超（Jimmy Song）',
    },
  };

  return {
    title: `AI Native Ecosystem ${r.year}`,
    thesis: 'Software is now written for agents, and increasingly by them.',
    description: `We read the public record of ${totals.projects} AI native open source projects, one by one, to see who sped up in ${r.year}, who stopped, and where the weight is moving.`,
    terrain: `The mountains are drawn from data. Left to right are ${totals.projects} projects, grouped by field into eight massifs. Each layer is a month, from January in front to December at the back. Height is the number of commits that month, on a compressed scale so that small projects stay visible. Each label gives a project’s busiest month.`,
    surge: {
      nav: 'Pace', title: `Commits grew to ${yearly} last year’s. The median project grew ${f.pct(momentum.medianGrowth)}.`,
      body: [`The ${totals.projects} projects made ${f.big(totals.commits)} commits in ${r.year}, up from ${f.big(totals.previousCommits)} the year before. The pace rose within the year too: December had ${withinYear} the commits of January.`,
        `A few projects account for much of that speed. Ten of them made up ${f.pct(momentum.topTenOfIncrease)} of the net increase, and ${shrinking} of ${momentum.established} comparable older projects made fewer commits than last year. The total nearly tripled, yet ${f.pct(shrinking / momentum.established)} of those projects still slowed down.`],
      histogram: `Commits compared with last year, ${momentum.established} older projects`,
      note: 'Comparable older projects made at least 200 commits in the previous year. The catalog takes popularity into account, so its total grew faster than open source as a whole.',
    },
    newcomers: {
      nav: 'Newcomers', title: `Projects born this year hold ${f.pct(newcomers.starShare)} of all stars`,
      body: [`${newcomers.count} projects were created in ${r.year}, ${f.pct(newcomers.countShare)} of the catalog. They take ${newcomers.inTop20} of the top 20 places by stars.`,
        `They are also more personal: ${f.pct(newcomers.userOwned)} were published from an individual account, against ${f.pct(owners.userShare)} across the catalog. Attention now arrives so fast that stars tell you how many people noticed, and little about whether a project will be there in three years.`],
      timeline: 'Each line is a project created this year. Height is its stars today.',
      note: 'The second half of the year looks thinner mainly because the catalog lags behind new projects, not because fewer were created.',
    },
    authorship: {
      nav: 'Authorship', title: 'AI now signs its work',
      body: [`In the average project, commits signed by an AI tool rose from ${f.pct(ai.monthly[0].share)} in January to ${f.pct(ai.monthly[peak].share)} in ${new Date(Date.UTC(2026, peak)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })}, and stood at ${f.pct(ai.monthly[11].share)} in December. At least one turned up in ${f.pct(ai.projectsWithAny / totals.projects)} of projects.`,
        `This is a lower bound. Many tools do not sign by default and developers can switch signatures off, so the real share should be higher. In ${ai.projectsMajority} projects, more than half of the sampled commits carry an AI signature.`],
      chart: 'Share of commits signed by an AI tool, average project', tools: `${ai.agents[0].name} appears in ${f.pct(ai.agents[0].commits / signed)} of signatures. Tools differ in whether they sign by default, so this shows who leaves a name, not market share.`,
      note: `The last ${r.samplePerMonth} commits of every month in every project, ${f.int(ai.sampledCommits)} in total. Only explicit signatures count: the author, Co-authored-by and Assisted-by.`,
    },
    readers: {
      nav: 'Readers', title: `${f.pct(agentFiles.anyShare)} of repositories keep instructions for agents`,
      body: [`A README is written for people. AGENTS.md is written for agents, and it is now in ${f.pct(agentsMd.share)} of repositories.`,
        `This is not limited to new projects. Of those created in ${r.year - 4} or earlier, ${f.pct(olderReady)} have added such files. For maintainers it is becoming as basic as a contributing guide.`],
      note: 'Counts instruction files and configuration folders at the root of the default branch, without judging their quality.',
    },
    languages: {
      nav: 'Languages', title: 'Python holds the base. Rust is taking the growth.',
      body: [`Python is still the main language of ${f.pct(language('Python').share)} of projects, but only ${f.pct(era('Python'))} of those created this year. Rust runs the other way: ${f.pct(language('Rust').share)} of all projects and ${f.pct(era('Rust'))} of new ones, up from ${f.pct(era('Rust', 1))} a year earlier.`,
        `TypeScript reached ${f.pct(era('TypeScript', 1))} of last year’s new projects and fell back to ${f.pct(era('TypeScript'))}. Our reading: agents increasingly run in terminals, sandboxes and gateways, which favours languages that start fast and ship as a single file.`],
      note: 'Main language as detected by GitHub. Projects from 2022 and earlier are grouped, because single years would be too small.',
    },
    gravity: {
      nav: 'Gravity', title: 'The weight is moving down, from chat to sandboxes',
      body: [`The median sandbox or runtime project made ${pace('sandboxes-runtimes')} the commits of last year. Observability reached ${pace('observability-monitoring')}, routing and gateways ${pace('llm-routing-gateways')}. At the other end, chat interfaces came in at ${pace('chat-interfaces')} and low-code builders at ${pace('low-code-builders')}. Desktop clients are the exception at ${pace('desktop-clients')}, though with only ${find(r.subCategories, 'desktop-clients').growthBase} comparable projects.`,
        'Once an agent works for hours at a time, the hard part is no longer the conversation. It is where the agent runs, who authorises it and what it costs. Those are infrastructure problems.'],
      chart: 'Commits compared with last year, median project in each subfield',
      note: 'Only subfields with at least five comparable projects. Small groups swing more; the number of comparable projects is in brackets.',
    },
    hubs: {
      nav: 'Hubs', title: 'Coding agents have become the platform to plug into',
      body: [`The catalog documents ${f.int(hubs.relationships)} relationships between projects, each backed by a source. ${first.name} (${first.connections}) and ${second.name} (${second.connections}) have the most, ahead of ${third.name} (${third.connections}).`,
        'The first compatibility question for a new tool is shifting from “which models do you support?” to “which agents do you support?”. Coding agents are becoming the platform that others adapt to.'],
      note: 'Relationships come from each project’s public documentation and are reviewed for this catalog. Well-documented projects are more likely to be recorded.',
    },
    dependence: {
      nav: 'Dependence', title: 'The hotter the field, the more it leans on single accounts',
      body: [`In ${concentration.solo} projects, at least three quarters of the commits made by people come from one account. That is ${f.pct(concentration.soloShare)} of the projects we could measure.`,
        `In developer tooling the figure is ${f.pct(field('coding-devtools').solo)}. In platform and infrastructure it is ${f.pct(field('platform-infra').solo)}. Infrastructure has the lowest median star count of all eight fields, and is the best prepared for someone taking a holiday. When you choose a dependency, check this before the stars.`],
      note: 'Based on the author accounts of sampled commits, without bots, release accounts and coding agents. Some accounts that sync mirrors may remain.',
    },
    rankings: { nav: 'Rankings', title: 'Change the ruler, change the ranking', body: ['Stars, speed, commits and integrations each put a different project first. Pick a measure to see who leads.'] },
    explorer: { nav: 'Explore', title: 'Change the axes and find your own answer', body: ['Each dot is a project. Choose what each axis shows, narrow it to one field, or look up a name you care about.'] },
    departures: {
      nav: 'Departures', title: 'The ones that left, and the ones that stopped',
      body: [`${maintenance.departures.length} projects left the catalog in ${r.year}; ${archived} of them had been archived. Another ${maintenance.silent} are still listed but had no commits in the last quarter.`,
        'Stopping is not always failure. Some were replaced by a successor, and some teams moved on to a product. For the people who depend on them the result is the same: it is time to plan a migration.'],
      note: 'Commits are counted on the default branch. A project that changed its default branch or moved repository can look like a sudden drop.',
    },
    watchlist: {
      nav: 'Next year', title: 'Five calls to check in a year',
      body: ['These are editorial judgements based on this year’s data, not statistical forecasts. The next edition will hold each one to account.'],
      items: [
        ['AI-signed commits will pass one in four', `${f.pct(ai.averageShare, 1)} across the year`],
        ['AGENTS.md will be in more than 70% of repositories', f.pct(agentsMd.share, 1)],
        ['Rust’s share of new projects will keep rising', f.pct(era('Rust'), 1)],
        ['Sandboxes, gateways and observability will still outgrow chat interfaces', `${pace('sandboxes-runtimes')}, ${pace('llm-routing-gateways')} and ${pace('observability-monitoring')}, against ${pace('chat-interfaces')}`],
        ['At least 30% of the projects born this year will halve their commits next year', `${f.pct(momentum.halved / momentum.established)} of older projects this year`],
      ],
    },
    method: {
      nav: 'Method', title: 'How this report was made',
      items: [
        ['Scope', `The ${totals.projects} open source projects listed in this catalog on the day of collection, counting each GitHub repository once. The date a project was listed plays no part in any ranking or calculation.`],
        ['Catalog history', 'We began compiling the catalog in the main site’s AI resources directory in July 2025. It moved to the standalone AI Native Landscape site in May 2026.'],
        ['Period', `Commits, merged pull requests, issues and releases cover ${r.period[0]} to ${r.period[1]} (UTC). On ${r.collectedAt} we read stars, forks and repository files.`],
        ['Sources', 'GitHub’s public API, this site’s health scores, and its reviewed project relationships and Tomb records.'],
        ['Not included', 'This edition did not collect historical star data or report stars gained during the year. Stars per day is a lifetime average as of the collection date.'],
        ['Limits', 'The catalog is maintained by hand and is not a random sample of open source. Commit counts depend on how a project merges. They suit trends, not comparing the effort of two projects.'],
      ],
    },
    pdf: {
      contents: 'Contents', explorer: `Each dot is a project, sized by stars, with the youngest on the left. Projects created this year made a median of ${f.int(byAge.young)} commits, against ${f.int(byAge.older)} for older ones, and most have not finished their first year. The catalog favours new projects that are active, which widens the gap.`,
      titles: { explorer: `The median new project made ${f.times(byAge.young / byAge.older)} the commits of an older one` },
      rankings: 'Stars, speed, commits and stars per day each put a different project first.',
      back: 'The online edition lets you filter by field, change the axes and look up any project.', byline: 'Jimmy Song',
    },
  };
}
