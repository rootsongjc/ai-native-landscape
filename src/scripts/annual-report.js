import { MEASURES, axis } from '../lib/annual-report-charts.mjs';
import { formatters, formatMeasure, REPORT_UI } from '../lib/annual-report-ui.mjs';

const root = document.querySelector('[data-report]');
const client = JSON.parse(root.querySelector('[data-report-client]').textContent);
const t = REPORT_UI[client.lang];
const f = formatters(client.lang);
const $ = (selector, scope = root) => scope.querySelector(selector);
const $$ = (selector, scope = root) => [...scope.querySelectorAll(selector)];
const escape = (value) => String(value).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]));
const shortName = (name) => name.split(/[:(]/)[0].trim();
const state = { lens: 'all', projects: [], bySlug: new Map(), rank: 'stars', rankQuery: '', rankCount: 12, x: 'ageDays', y: 'commits' };
const inLens = (project) => state.lens === 'all' || project.category === state.lens;
const matches = (project, query) => !query || `${project.name} ${project.repo}`.toLowerCase().includes(query);

function spark(values) {
  const max = Math.max(...values, 1);
  return `<svg class="ar-spark" viewBox="0 0 48 16" preserveAspectRatio="none" aria-hidden="true">${values.map((value, index) => { const height = value ? Math.max((value / max) * 16, 0.8) : 0.4; return `<rect x="${index * 4}" y="${16 - height}" width="3" height="${height}"/>`; }).join('')}</svg>`;
}

// Tooltip
const tip = $('[data-tip-box]');
function projectTip(project) {
  const rows = ['stars', 'commits', 'growth', 'contributors', 'aiShare', 'health']
    .map((key) => [t.measures[key], MEASURES[key].value(project), key])
    .filter(([, value]) => Number.isFinite(value));
  return `<strong>${escape(project.name)}</strong>${escape(client.categories[project.category])}${project.language ? ` · ${escape(project.language)}` : ''}
<dl>${rows.map(([label, value, key]) => `<dt>${label}</dt><dd>${formatMeasure(key, value, f)}</dd>`).join('')}</dl>${spark(project.commits)}`;
}
function place(x, y) {
  const box = tip.getBoundingClientRect();
  const left = x + 18 + box.width > innerWidth - 8 ? x - box.width - 18 : x + 18;
  const top = y + 18 + box.height > innerHeight - 8 ? y - box.height - 18 : y + 18;
  tip.style.transform = `translate(${Math.max(8, left)}px,${Math.max(8, top)}px)`;
}
let shown = null;
function show(target, x, y) {
  const project = target.dataset.p && state.bySlug.get(target.dataset.p);
  if (!project && !target.dataset.tip) return hide();
  if (shown !== target) {
    shown = target;
    if (project) tip.innerHTML = projectTip(project);
    else {
      const [title, ...rest] = target.dataset.tip.split('\n');
      tip.innerHTML = `<strong>${escape(title)}</strong>${escape(rest.join('\n'))}`;
    }
    tip.hidden = false;
    $$('.ar-hub .is-same').forEach((node) => node.classList.remove('is-same'));
    if (target.closest('.ar-hub p')) $$(`.ar-hub p [data-p="${CSS.escape(target.dataset.p)}"]`).forEach((node) => node.classList.add('is-same'));
  }
  place(x, y);
}
function hide() {
  shown = null;
  tip.hidden = true;
  $$('.ar-hub .is-same').forEach((node) => node.classList.remove('is-same'));
}
root.addEventListener('pointermove', (event) => {
  const target = event.target.closest('[data-p],[data-tip]');
  if (target) show(target, event.clientX, event.clientY);
  else if (!event.target.closest('[data-terrain]')) hide();
});
root.addEventListener('pointerleave', hide);
root.addEventListener('focusin', (event) => {
  const target = event.target.closest('[data-p]');
  if (target) { const box = target.getBoundingClientRect(); show(target, box.left, box.bottom); }
});
root.addEventListener('focusout', hide);
addEventListener('scroll', hide, { passive: true });
addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(); });

// Terrain: the nearest project to the pointer
const terrain = $('[data-terrain]');
const plumb = $('[data-plumb]');
const columns = JSON.parse(terrain.dataset.columns);
let column = null;
terrain.addEventListener('pointermove', (event) => {
  if (event.target.closest('.ar-summit')) { plumb.hidden = true; return; }
  const box = terrain.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * 100;
  column = columns.reduce((best, item) => (Math.abs(item[1] - x) < Math.abs(best[1] - x) ? item : best));
  const project = state.bySlug.get(column[0]);
  if (!project) return;
  plumb.hidden = false;
  plumb.style.left = `${column[1]}%`;
  if (shown !== column) { shown = column; tip.innerHTML = projectTip(project); tip.hidden = false; }
  place(event.clientX, event.clientY);
});
terrain.addEventListener('pointerleave', () => { plumb.hidden = true; column = null; hide(); });
terrain.addEventListener('click', (event) => {
  if (column && event.pointerType === 'mouse' && !event.target.closest('a')) location.href = `${client.projectBase}${column[0]}/`;
});

// Chapter bar
const bar = $('[data-bar]');
const chapterList = $('[data-chapters]');
const links = new Map($$('a', chapterList).map((link) => [link.hash.slice(1), link]));
const chapters = $$('[data-chapter]');
const siteHeader = document.querySelector('.site-header');
const measureHeader = () => root.style.setProperty('--head', `${siteHeader ? siteHeader.offsetHeight : 0}px`);
measureHeader();
addEventListener('resize', measureHeader);
let current = null;
let queued = false;
function track() {
  queued = false;
  const first = chapters[0].getBoundingClientRect().top;
  const total = root.getBoundingClientRect().bottom - first - innerHeight;
  bar.style.setProperty('--progress', Math.min(1, Math.max(0, -first / total)));
  const active = chapters.filter((chapter) => chapter.getBoundingClientRect().top < innerHeight * 0.4).at(-1)?.id || null;
  if (active === current) return;
  links.get(current)?.removeAttribute('aria-current');
  current = active;
  const link = links.get(active);
  if (!link) return;
  link.setAttribute('aria-current', 'true');
  chapterList.scrollTo({ left: link.offsetLeft - chapterList.offsetLeft - chapterList.clientWidth / 2 + link.offsetWidth / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(track); } }, { passive: true });
track();

// Agent files
const readers = $('[data-readers]');
function renderFiles() {
  const file = readers.dataset.file;
  for (const group of $$('.ar-waffle > div', readers)) {
    const cells = $$('[data-files]', group);
    const on = cells.filter((cell) => { const has = file === 'any' ? cell.dataset.files !== '' : cell.dataset.files.split(' ').includes(file); cell.classList.toggle('is-on', has); return has; });
    $('[data-waffle-share]', group).textContent = f.pct(on.length / cells.length);
  }
}
for (const button of $$('[data-file-button]', readers)) {
  button.addEventListener('click', () => {
    readers.dataset.file = button.dataset.fileButton;
    $$('[data-file-button]', readers).forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    renderFiles();
  });
}

// Rankings
const rankBody = $('[data-rank-body]');
const rankMore = $('[data-rank-more]');
function renderRank() {
  const { value } = MEASURES[state.rank];
  const ranked = state.projects.filter(inLens).map((project) => ({ project, value: value(project) })).filter((row) => Number.isFinite(row.value))
    .sort((a, b) => b.value - a.value || b.project.stars - a.project.stars).map((row, index) => ({ ...row, rank: index + 1 }));
  const rows = ranked.filter(({ project }) => matches(project, state.rankQuery));
  $('[data-rank-head]').textContent = t.measures[state.rank];
  rankBody.innerHTML = rows.slice(0, state.rankCount).map(({ project, value: amount, rank }) => `<tr data-c="${project.category}"><td>${rank}</td><th scope="row"><a href="${client.projectBase}${project.slug}/" data-p="${project.slug}">${escape(project.name)}</a></th><td class="is-wide"><span class="ar-field">${escape(client.categories[project.category])}</span></td><td class="is-wide">${escape(project.language || '–')}</td><td class="is-wide">${spark(project.commits)}</td><td class="is-num">${formatMeasure(state.rank, amount, f)}</td></tr>`).join('');
  $('[data-rank-empty]').hidden = rows.length > 0;
  rankMore.hidden = rows.length <= 12;
  rankMore.textContent = rows.length > state.rankCount ? t.showMore : t.showLess;
}
for (const button of $$('[data-rank-by]')) {
  button.addEventListener('click', () => {
    state.rank = button.dataset.rankBy;
    state.rankCount = 12;
    $$('[data-rank-by]').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    renderRank();
  });
}
rankMore.addEventListener('click', () => {
  if (rankMore.textContent === t.showLess) { state.rankCount = 12; renderRank(); $('#rankings').scrollIntoView(); } else { state.rankCount += 24; renderRank(); }
});
$('[data-rank-search]').addEventListener('input', (event) => { state.rankQuery = event.target.value.trim().toLowerCase(); state.rankCount = 12; renderRank(); });

// Explorer
const dots = new Map($$('.ar-star').map((dot) => [dot.dataset.p, dot]));
const cloud = $('[data-cloud]');
const explorerSearch = $('[data-explorer-search]');
function renderExplorer() {
  const axes = { x: axis(state.projects, state.x), y: axis(state.projects, state.y) };
  const query = explorerSearch.value.trim().toLowerCase();
  const points = [];
  const maxStars = Math.max(...state.projects.map(({ stars }) => stars));
  for (const project of state.projects) {
    const left = axes.x.at(MEASURES[state.x].value(project));
    const bottom = axes.y.at(MEASURES[state.y].value(project));
    let dot = dots.get(project.slug);
    const visible = left !== null && bottom !== null && Number.isFinite(left) && Number.isFinite(bottom);
    if (!dot && visible) {
      dot = document.createElement('a');
      dot.className = 'ar-star';
      dot.href = `${client.projectBase}${project.slug}/`;
      Object.assign(dot.dataset, { p: project.slug, c: project.category });
      dot.setAttribute('aria-label', project.name);
      dot.tabIndex = -1;
      dot.style.setProperty('--r', `${(4 + Math.sqrt(project.stars / maxStars) * 26).toFixed(1)}px`);
      cloud.append(dot);
      dots.set(project.slug, dot);
    }
    if (!dot) continue;
    dot.hidden = !visible;
    dot.tabIndex = visible && query && inLens(project) && matches(project, query) ? 0 : -1;
    if (!visible) continue;
    dot.style.left = `${left.toFixed(2)}%`;
    dot.style.bottom = `${bottom.toFixed(2)}%`;
    const found = query && matches(project, query);
    dot.classList.toggle('is-found', Boolean(found));
    dot.classList.toggle('is-missed', Boolean(query && !found));
    if (inLens(project) && (!query || found)) points.push({ project, left, bottom });
  }
  const named = [];
  for (const point of points.sort((a, b) => b.project.stars - a.project.stars).slice(0, 60)) {
    if (named.length < 12 && named.every((other) => Math.abs(other.left - point.left) > 11 || Math.abs(other.bottom - point.bottom) > 5)) named.push(point);
  }
  $('[data-names]').innerHTML = named.map(({ project, left, bottom }) => `<span class="ar-star-name${left > 84 ? ' is-end' : ''}" style="left:${left}%;bottom:${bottom}%">${escape(shortName(project.name))}</span>`).join('');
  $('[data-grid-y]').innerHTML = axes.y.ticks.map((tick) => `<i class="ar-grid" style="bottom:${axes.y.at(tick)}%"><em>${formatMeasure(state.y, tick, f)}</em></i>`).join('');
  $('[data-grid-x]').innerHTML = axes.x.ticks.map((tick) => `<span style="left:${axes.x.at(tick)}%">${formatMeasure(state.x, tick, f)}</span>`).join('');
  $('[data-name-y]').textContent = `↑ ${t.measures[state.y]}`;
  $('[data-name-x]').textContent = `${t.measures[state.x]} →`;
  $('[data-explorer-count]').textContent = t.shown(points.length);
}
for (const select of $$('[data-axis]')) select.addEventListener('change', () => { state[select.dataset.axis] = select.value; renderExplorer(); });
explorerSearch.addEventListener('input', renderExplorer);

// Lens
const lensSelect = $('[data-lens-select]');
function renderFigures() {
  const own = state.projects.filter(inLens);
  const total = (value) => own.reduce((result, project) => result + (value(project) || 0), 0);
  const read = own.filter(({ aiShare }) => aiShare !== null);
  const values = {
    count: f.int(own.length), stars: f.big(total((p) => p.stars)), commits: f.big(total((p) => p.commitsTotal)), merged: f.big(total((p) => p.mergedPullRequests)),
    newcomers: f.int(own.filter((p) => p.createdAt.startsWith(String(state.year))).length),
    ai: f.pct(read.reduce((result, p) => result + p.aiShare, 0) / read.length), ready: f.pct(own.filter((p) => p.agentFiles.length).length / own.length),
  };
  for (const [key, value] of Object.entries(values)) $(`[data-figure="${key}"]`).textContent = value;
}
function setLens(lens) {
  state.lens = lens;
  root.dataset.lens = lens;
  lensSelect.value = lens;
  $$('[data-lens-button]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.lensButton === lens)));
  const url = new URL(location.href);
  if (lens === 'all') url.searchParams.delete('field'); else url.searchParams.set('field', lens);
  history.replaceState(null, '', url);
  if (!state.projects.length) return;
  state.rankCount = 12;
  renderFigures(); renderRank(); renderExplorer();
}
lensSelect.addEventListener('change', () => setLens(lensSelect.value));
$$('[data-lens-button]').forEach((button) => button.addEventListener('click', () => setLens(button.dataset.lensButton)));

try {
  const response = await fetch(client.data);
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  state.year = data.year;
  state.projects = data.projects;
  state.bySlug = new Map(data.projects.map((project) => [project.slug, project]));
} catch {
  $$('.ar-controls').forEach((controls) => { controls.outerHTML = `<p class="ar-note">${t.dataError}</p>`; });
  rankMore.hidden = true;
}
if (state.projects.length) {
  const requested = new URL(location.href).searchParams.get('field');
  if (client.categories[requested] && requested !== state.lens) {
    setLens(requested);
  } else {
    renderFigures(); renderRank(); renderExplorer();
  }
}
