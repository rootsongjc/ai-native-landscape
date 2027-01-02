// Geometry shared by the server-rendered charts and the browser script. Every function is pure
// and returns percentages or viewBox units, so one chart serves the page and the PDF.
export const TERRAIN = { width: 1000, height: 560, step: 11, amplitude: 405, exponent: 0.4 };

// One massif per category, ordered by the height of its peak. Inside a massif the busiest
// project stands in the middle and the others fall away on both sides.
export function terrainLayout(projects, categories) {
  const summit = (key) => Math.max(...projects.filter((project) => project.category === key).flatMap((project) => project.commits));
  const order = categories.map(({ key }) => ({ key, height: summit(key) })).sort((a, b) => a.height - b.height);
  const gap = 7;
  const slots = projects.length + gap * (order.length + 1);
  const columns = [];
  const massifs = [];
  let slot = gap;
  for (const { key } of order) {
    const own = projects.filter((project) => project.category === key).sort((a, b) => b.commitsTotal - a.commitsTotal);
    const arranged = [];
    own.forEach((project, index) => (index % 2 ? arranged.push(project) : arranged.unshift(project)));
    const start = slot;
    arranged.forEach((project) => { columns.push({ project, x: (slot / slots) * 100 }); slot += 1; });
    massifs.push({ key, from: (start / slots) * 100, to: ((slot - 1) / slots) * 100, peak: columns.find(({ project }) => project === own[0]) });
    slot += gap;
  }
  return { columns, massifs };
}

// A curve through every point that never rises above the two points it joins.
function ridgeLine(points) {
  return points.map(([x, y], index) => {
    if (!index) return `${x.toFixed(1)},${y.toFixed(1)}`;
    const [px, py] = points[index - 1];
    const middle = ((px + x) / 2).toFixed(1);
    return `C${middle},${py.toFixed(1)} ${middle},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  }).join('');
}

const terrainMax = (columns) => Math.max(...columns.flatMap(({ project }) => project.commits));

export function terrainRidges(columns, massifs, { bucketWidth = 0 } = {}) {
  const { width, height, step, amplitude, exponent } = TERRAIN;
  const max = terrainMax(columns);
  const ranges = massifs.map(({ from, to }) => ({
    from, to, columns: columns.filter(({ x }) => x >= from && x <= to),
  }));
  return Array.from({ length: 12 }, (_, month) => {
    const base = height - 18 - month * step;
    const points = ranges.map(({ from, to, columns: local }) => {
      // Thumbnails retain the tallest peak within each band, without shipping every SVG point.
      if (bucketWidth > 0) {
        const peaks = new Map();
        for (const column of local) {
          const key = Math.floor((column.x - from) / bucketWidth);
          const peak = peaks.get(key);
          if (!peak || column.project.commits[month] > peak.project.commits[month]) peaks.set(key, column);
        }
        local = [...peaks.values()];
      }
      return ridgeLine([
        [(from / 100) * width - 4, base],
        ...local.map(({ project, x }) => [(x / 100) * width, base - ((project.commits[month] / max) ** exponent) * amplitude]),
        [(to / 100) * width + 4, base],
      ]);
    });
    return { month, path: `M0,${height}L0,${base}L${points.join('L')}L${width},${base}L${width},${height}Z` };
  }).reverse();
}

// The highest point a project reaches, as a percentage from the top.
export function terrainSummit(columns, project) {
  const { height, step, amplitude, exponent } = TERRAIN;
  const max = terrainMax(columns);
  return Math.min(...project.commits.map((value, month) => height - 18 - month * step - ((value / max) ** exponent) * amplitude)) / height * 100;
}

export function stack(series, width, height, max) {
  const length = series[0].values.length;
  const base = new Array(length).fill(0);
  const x = (index) => ((index / (length - 1)) * width).toFixed(1);
  const y = (value) => (height - (value / max) * height).toFixed(1);
  return series.map(({ key, values }) => {
    const lower = [...base];
    values.forEach((value, index) => { base[index] += value; });
    const upper = base.map((value, index) => `${x(index)},${y(value)}`);
    return {
      key,
      path: `M${upper.join('L')}L${lower.map((value, index) => `${x(index)},${y(value)}`).reverse().join('L')}Z`,
      end: 100 - ((lower.at(-1) + base.at(-1)) / 2 / max) * 100,
    };
  });
}

export const linePath = (values, width, height, max) => `M${values.map((value, index) => `${((index / (values.length - 1)) * width).toFixed(1)},${(height - (value / max) * height).toFixed(1)}`).join('L')}`;

// Pushes labels apart so that none is closer than `gap`, keeping their order.
export function spread(items, gap, key = 'end', limit = 100) {
  const placed = [...items].sort((a, b) => a[key] - b[key]).map((item) => ({ ...item, at: item[key] }));
  for (let index = 1; index < placed.length; index += 1) placed[index].at = Math.max(placed[index].at, placed[index - 1].at + gap);
  for (let index = placed.length - 1; index >= 0; index -= 1) placed[index].at = Math.min(placed[index].at, index === placed.length - 1 ? limit : placed[index + 1].at - gap);
  return placed;
}

export const logPosition = (value, min, max) => ((Math.log10(Math.max(value, min)) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))) * 100;

// The measures a reader can put on an axis or sort a ranking by.
export const MEASURES = {
  stars: { value: (p) => p.stars, scale: 'log' },
  starsPerDay: { value: (p) => p.starsPerDay, scale: 'log' },
  commits: { value: (p) => p.commitsTotal, scale: 'log' },
  growth: { value: (p) => (p.previousCommits >= 200 && p.commitsTotal ? p.commitsTotal / p.previousCommits : null), scale: 'log', ticks: [0.01, 0.1, 0.5, 1, 2, 10, 50] },
  merged: { value: (p) => p.mergedPullRequests, scale: 'log' },
  contributors: { value: (p) => p.contributors, scale: 'log' },
  ageDays: { value: (p) => p.ageDays / 365.25, scale: 'log', ticks: [0.1, 0.25, 0.5, 1, 2, 5, 10] },
  health: { value: (p) => p.health, scale: 'linear' },
  aiShare: { value: (p) => p.aiShare, scale: 'linear' },
  topAuthorShare: { value: (p) => p.topAuthorShare, scale: 'linear' },
  connections: { value: (p) => p.connections || null, scale: 'log' },
  mergeHours: { value: (p) => p.mergeHours, scale: 'log' },
};

const LOG_TICKS = [0.01, 0.1, 1, 10, 100, 1000, 10000, 100000, 1000000];

export function axis(projects, key) {
  const { value, scale, ticks = LOG_TICKS } = MEASURES[key];
  const values = projects.map(value).filter((item) => Number.isFinite(item) && (scale === 'linear' || item > 0));
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (scale === 'log') {
    min /= 1.25; max *= 1.25;
    return { ticks: ticks.filter((tick) => tick >= min && tick <= max), at: (item) => (item > 0 ? logPosition(item, min, max) : null) };
  }
  const unit = max <= 1;
  min = unit ? 0 : Math.floor(min / 10) * 10;
  max = unit ? 1 : 100;
  const pad = (max - min) * 0.02;
  return {
    ticks: unit ? [0, 0.25, 0.5, 0.75, 1] : Array.from({ length: (max - min) / 10 + 1 }, (_, index) => min + index * 10),
    at: (item) => (Number.isFinite(item) ? ((item - min + pad) / (max - min + pad * 2)) * 100 : null),
  };
}
