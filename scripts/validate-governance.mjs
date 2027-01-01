import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadProjectDocuments } from './lib.mjs';
import { AFFILIATION_TYPES, FOUNDATION_STAGES, SPECIAL_GOVERNANCE_FILTERS, TECHNICAL_TYPES } from '../src/lib/governance.mjs';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && Boolean(value.trim());
const id = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const https = value => {
  if (!text(value) || !value.startsWith('https://')) return false;
  try { const parsed = new URL(value); return !parsed.username && !parsed.password && Boolean(parsed.hostname); } catch { return false; }
};
const date = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value);
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === value;
};

export function validateGovernance(data, slugs) {
  const errors = [];
  function fields(value, where, allowed) {
    if (!object(value)) { errors.push(`${where}: expected an object`); return false; }
    for (const key of Object.keys(value)) if (!allowed.includes(key)) errors.push(`${where}.${key}: unknown field`);
    return true;
  }
  function bilingual(value, where) {
    if (fields(value, where, ['en', 'zh']) && (!text(value.en) || !text(value.zh))) errors.push(`${where}: both en and zh are required`);
  }
  function evidence(value, where) {
    if (!fields(value, where, ['url', 'verifiedOn', 'marker'])) return;
    if (!https(value.url)) errors.push(`${where}: expected an official HTTPS URL`);
    if (!date(value.verifiedOn) || typeof value.verifiedOn !== 'string') errors.push(`${where}: invalid verification date`);
    if ('marker' in value && !text(value.marker)) errors.push(`${where}: empty source marker`);
  }
  if (!fields(data, 'governance', ['organizations', 'projects'])) return errors;
  const { organizations, projects } = data;
  if (!object(organizations) || !object(projects)) return [...errors, 'governance: organizations and projects must be objects'];
  for (const [key, org] of Object.entries(organizations)) {
    const where = `organizations.${key}`;
    if (!id(key) || [...SPECIAL_GOVERNANCE_FILTERS, 'linux-family'].includes(key)) errors.push(`${where}: invalid or reserved ID`);
    if (!fields(org, where, ['name', 'url', 'short', 'parent', 'independent'])) continue;
    bilingual(org.name, `${where}.name`);
    if (!https(org.url)) errors.push(`${where}: invalid website`);
    if ('short' in org && !text(org.short)) errors.push(`${where}: invalid short name`);
    if ('independent' in org && typeof org.independent !== 'boolean') errors.push(`${where}: independent must be a boolean`);
    if (org.independent && org.parent) errors.push(`${where}: independent organization cannot have a parent`);
    if ('parent' in org && (!id(org.parent) || !Object.hasOwn(organizations, org.parent))) errors.push(`${where}: unknown parent`);
    const seen = new Set([key]);
    let parent = org.parent;
    while (typeof parent === 'string' && Object.hasOwn(organizations, parent)) {
      if (seen.has(parent)) { errors.push(`${where}: cyclic organization hierarchy`); break; }
      seen.add(parent);
      parent = organizations[parent]?.parent;
    }
  }
  for (const [slug, project] of Object.entries(projects)) {
    const where = `projects.${slug}`;
    if (!slugs.has(slug)) errors.push(`${where}: not a catalog project`);
    if (!fields(project, where, ['affiliations', 'technical'])) continue;
    const { affiliations, technical } = project;
    if (!('affiliations' in project) && !('technical' in project)) errors.push(`${where}: no affiliation or technical governance`);
    if ('affiliations' in project) {
      if (!Array.isArray(affiliations) || !affiliations.length) errors.push(`${where}: expected at least one affiliation`);
      else {
        const seen = new Set();
        for (const [i, record] of affiliations.entries()) {
          const row = `${where}.affiliations[${i}]`;
          if (!fields(record, row, ['organization', 'type', 'stage', 'via', 'evidence', 'donation'])) continue;
          if (!id(record.organization) || !Object.hasOwn(organizations, record.organization)) errors.push(`${row}: unknown organization`);
          if (!AFFILIATION_TYPES.includes(record.type)) errors.push(`${row}: unknown affiliation type`);
          if (seen.has(record.organization)) errors.push(`${row}: duplicate organization`);
          seen.add(record.organization);
          if ('stage' in record && (record.type !== 'hosted' || !FOUNDATION_STAGES.includes(record.stage))) errors.push(`${row}: invalid foundation stage`);
          if ('via' in record) bilingual(record.via, `${row}.via`);
          evidence(record.evidence, `${row}.evidence`);
          if ('donation' in record) {
            if (record.type !== 'hosted') errors.push(`${row}: a documented donation requires a hosted project`);
            evidence(record.donation, `${row}.donation`);
          }
        }
      }
    }
    if ('technical' in project && fields(technical, `${where}.technical`, ['type', 'summary', 'evidence'])) {
      if (!TECHNICAL_TYPES.includes(technical.type)) errors.push(`${where}.technical: unknown governance type`);
      bilingual(technical.summary, `${where}.technical.summary`);
      evidence(technical.evidence, `${where}.technical.evidence`);
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(fs.readFileSync(new URL('../data/governance.json', import.meta.url), 'utf8'));
  const errors = validateGovernance(data, new Set(loadProjectDocuments().map(project => project.slug)));
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log(`Validated governance: ${Object.keys(data.projects).length} projects, ${Object.keys(data.organizations).length} organizations.`);
}
