import { LINUX_FOUNDATION } from './governance.mjs';

export function readHomeFilters(params, { foundations, technicalTypes, categories }) {
  const foundation = params.get('foundation');
  const technical = params.get('governance');
  const category = params.get('category');
  return {
    foundation: foundations.has(foundation) ? foundation : '',
    technical: technicalTypes.has(technical) ? technical : '',
    category: categories.has(category) ? category : '',
    includeLinuxFamily: foundation === LINUX_FOUNDATION && foundations.has(foundation) && params.get('foundationScope') === 'family',
  };
}

export function writeHomeFilters(params, { foundation, technical, category, includeLinuxFamily }) {
  for (const [key, value] of Object.entries({
    foundation, governance: technical, category, foundationScope: foundation === LINUX_FOUNDATION && includeLinuxFamily ? 'family' : '',
  })) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
}

// Both Astro scripts can initialize in either order. Keep the current selection
// by map root so a map mounted after the homepage controller gets it too.
const mapFilters = new WeakMap();
const filterEvent = 'landscape:filter';

export function setMapProjectFilter(map, slugs) {
  if (!map) return;
  mapFilters.set(map, slugs);
  map.dispatchEvent(new Event(filterEvent));
}

export function onMapProjectFilter(map, apply) {
  const sync = () => apply(mapFilters.get(map) ?? null);
  map.addEventListener(filterEvent, sync);
  sync();
}
