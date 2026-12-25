export const DEFAULT_NEIGHBORS = 6;
// A detail page embeds at most MAX_INLINE_EDGES relationships. The rest load from /ecosystem/<slug>/<lang>.json when the reader expands the list.
export const MAX_INLINE_EDGES = 30;
export const RELATION_TYPES = {
  integration: { en: 'Official integration', zh: '官方集成', directed: true },
  'runtime-dependency': { en: 'Core runtime dependency', zh: '核心运行依赖', directed: true },
  compatibility: { en: 'Compatibility', zh: '兼容', directed: false },
  'co-use': { en: 'Documented combination', zh: '文档验证的配套', directed: false },
};
export const ecosystemCopy = (lang) => lang === 'zh' ? {
  title: '项目生态', intro: '谁使用它，它与什么一起运行。每条关系都有官方证据和适用条件。',
  empty: '此项目的生态关系尚未整理。', pilot: 'GPU 推理试点', graph: '显示图谱', list: '隐藏图谱',
  evidence: '用途与证据', verified: '核实日期', conditions: '适用条件', details: '项目详情', center: '以此为中心',
  more: '展开全部关系', less: '收起更多关系', capabilities: '能力定位', all: '全部能力',
  note: '箭头从集成方或使用方指向目标；无箭头表示对称关系。层级表示能力，不表示依赖。',
  graphNote: '图谱显示前 {n} 个直接邻居，其余请在关系列表中查看，或按类型筛选。', shown: '个直接邻居', reset: '回到当前项目', source: '官方来源',
  failed: '无法加载该项目的生态视图。', moreFailed: '其余关系加载失败。', retry: '重试', open: '打开项目页面',
} : {
  title: 'Project ecosystem', intro: 'Who uses it, and what it runs with. Every relationship has official evidence and conditions.',
  empty: 'Ecosystem relationships have not been curated for this project yet.', pilot: 'GPU inference pilot', graph: 'Show graph', list: 'Hide graph',
  evidence: 'Purpose & evidence', verified: 'Verified', conditions: 'Conditions', details: 'Project details', center: 'Center on this project',
  more: 'Show all relationships', less: 'Show fewer relationships', capabilities: 'Capabilities', all: 'All capabilities',
  note: 'Arrows point from integrator or consumer to target; no arrow means a symmetric relationship. Layers describe capabilities, not dependencies.',
  graphNote: 'The graph shows the first {n} neighbors. Use the list view or the type filter to see the rest.', shown: 'direct neighbors', reset: 'Back to this project', source: 'Official source',
  failed: 'The ecosystem view for this project could not be loaded.', moreFailed: 'The remaining relationships could not be loaded.', retry: 'Try again', open: 'Open the project page',
};

export function validateEcosystem(data, projects) {
  const errors = [];
  const ids = new Set(projects.map(p => p.slug));
  const bilingual = value => value && ['en', 'zh'].every(lang => typeof value[lang] === 'string' && value[lang].trim());
  if (data.version !== 1) errors.push('Unsupported ecosystem version');
  for (const [key, label] of Object.entries(data.capabilities || {})) {
    if (!bilingual(label)) errors.push(`Capability ${key}: bilingual label required`);
  }
  for (const [id, layers] of Object.entries(data.projects || {})) {
    if (!ids.has(id)) errors.push(`Unknown project ID: ${id}`);
    if (!Array.isArray(layers) || !layers.length || new Set(layers).size !== layers.length || layers.some(l => !data.capabilities?.[l])) errors.push(`${id}: invalid capabilities`);
  }
  if (!Array.isArray(data.relationships)) return [...errors, 'Relationships must be an array'];
  const edgeIds = new Set();
  const pairs = new Set();
  for (const edge of data.relationships) {
    const prefix = edge.id || 'Unnamed edge';
    if (!edge.id || edgeIds.has(edge.id)) errors.push(`${prefix}: missing or duplicate edge ID`);
    edgeIds.add(edge.id);
    if (edge.source === edge.target) errors.push(`${prefix}: self-loop`);
    for (const id of [edge.source, edge.target]) {
      if (!ids.has(id) || !Object.hasOwn(data.projects || {}, id)) errors.push(`${prefix}: dangling project ID ${id}`);
    }
    const type = RELATION_TYPES[edge.type];
    if (!type || edge.direction !== (type.directed ? 'directed' : 'undirected')) errors.push(`${prefix}: invalid relation type/direction`);
    const pair = [edge.source, edge.target].sort().join('|');
    if (pairs.has(pair)) errors.push(`${prefix}: duplicate edge`);
    pairs.add(pair);
    if (!bilingual(edge.purpose) || !bilingual(edge.conditions)) errors.push(`${prefix}: bilingual purpose and conditions required`);
    // Text is published as written, so an unresolved {T} or {S} would reach the page.
    if (['purpose', 'conditions'].some(field => /\{[TS]\}/.test(`${edge[field]?.en} ${edge[field]?.zh}`))) errors.push(`${prefix}: unresolved project name placeholder`);
    if (!Array.isArray(edge.evidence) || !edge.evidence.length) errors.push(`${prefix}: missing evidence`);
    for (const evidence of edge.evidence || []) {
      try { if (new URL(evidence.url).protocol !== 'https:') throw new Error(); }
      catch { errors.push(`${prefix}: invalid source URL`); }
      if (!bilingual(evidence.summary)) errors.push(`${prefix}: bilingual evidence required`);
      const date = evidence.verifiedOn;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0,10)) errors.push(`${prefix}: invalid verification date`);
    }
  }
  return errors;
}

// The same single stored edge powers the view at either endpoint.
export function relationshipsFor(data, id) {
  return data.relationships.filter(e => e.source === id || e.target === id).map(edge => ({
    ...edge, neighbor: edge.source === id ? edge.target : edge.source,
    orientation: edge.direction === 'undirected' ? 'symmetric' : edge.source === id ? 'outgoing' : 'incoming',
  }));
}

const ORIENTATION_ORDER = { incoming: 0, outgoing: 1, symmetric: 2 };

export function sortRelationships(edges) {
  return edges.sort((a, b) => ORIENTATION_ORDER[a.orientation] - ORIENTATION_ORDER[b.orientation]);
}

// The page and the JSON endpoint take the same tail, so positions match.
export function splitRelationships(data, id) {
  const edges = sortRelationships(relationshipsFor(data, id));
  return { edges, inline: edges.slice(0, MAX_INLINE_EDGES), overflow: edges.slice(MAX_INLINE_EDGES) };
}

export function neighborhood(data, id, expanded = false) {
  const edges = relationshipsFor(data, id);
  const neighbors = [...new Set(edges.map(e => e.neighbor))];
  const visible = expanded ? neighbors : neighbors.slice(0, DEFAULT_NEIGHBORS);
  return { edges: edges.filter(e => visible.includes(e.neighbor)), neighbors: visible, total: neighbors.length, hidden: neighbors.length - visible.length };
}

// The inline Markdown that a quoted line carries: a code span, bold text or a link.
const INLINE_MARKDOWN = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^()\s]*)\)/g;
// A file of a repository at a revision: https://github.com/<owner>/<repo>/blob/<revision>/<path>.
const REVISION = /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\//;
const withoutMarkers = text => text.replace(/`([^`]*)`/g, '$1').replace(/\*\*/g, '');

// An evidence summary quotes its source as written, markers included, because the weekly report looks for the
// quote between “ and ”. This splits a summary into what a page renders: strings, { text, code },
// { text, strong } and { text, href }. An absolute link is kept as written. A relative link is resolved
// against the cited file and kept only inside its revision: the base of any other one would be a guess,
// so the link is shown as its text.
export function summaryParts(summary, source) {
  const parts = [];
  const push = (text, mark) => {
    if (!text) return;
    const last = parts.at(-1);
    if (!mark && typeof last === 'string') parts[parts.length - 1] = last + text;
    else parts.push(mark ? { text, ...mark } : text);
  };
  const link = (label, href) => {
    const text = withoutMarkers(label);
    const revision = typeof source === 'string' ? source.match(REVISION)?.[0] : null;
    let target = /^[a-z][a-z0-9+.-]*:/i.test(href) ? href : null;
    if (!target && revision && href) {
      // A relative reference with an invalid host throws: it stays text like any other unresolved link.
      try {
        const resolved = new URL(href, source).href;
        if (resolved.startsWith(revision)) target = resolved;
      } catch {}
    }
    return /^https?:\/\//i.test(target || '') ? { text, href: target } : text;
  };
  let last = 0;
  for (const match of summary.matchAll(INLINE_MARKDOWN)) {
    const [whole, code, bold, label, href] = match;
    push(summary.slice(last, match.index));
    if (code !== undefined) push(code, { code: true });
    else if (bold === undefined) {
      const part = link(label, href);
      if (typeof part === 'string') push(part); else parts.push(part);
    }
    // Bold text around a link or a code span keeps that mark; its own words become strong.
    else for (const part of summaryParts(bold, source)) typeof part === 'string' ? push(part, { strong: true }) : parts.push(part);
    last = match.index + whole.length;
  }
  push(summary.slice(last));
  return parts;
}
