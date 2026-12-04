// Relationships that a detail page does not embed, served per project and language.
import data from '../../../../data/ecosystem.json';
import { getProjects } from '../../../lib/landscape.mjs';
import { splitRelationships } from '../../../lib/ecosystem.mjs';

const LANGS = ['en', 'zh'];

export function getStaticPaths() {
  return Object.keys(data.projects)
    .filter(slug => splitRelationships(data, slug).overflow.length > 0)
    .flatMap(slug => LANGS.map(lang => ({ params: { slug, lang } })));
}

export function GET({ params }) {
  const { slug, lang } = params;
  const { overflow } = splitRelationships(data, slug);
  const names = new Map(getProjects().map(project => [project.slug, project.name]));
  const text = value => value[lang];
  const relationships = overflow.map(edge => ({
    id: edge.id,
    type: edge.type,
    orientation: edge.orientation,
    from: names.get(edge.source) ?? edge.source,
    to: names.get(edge.target) ?? edge.target,
    neighbor: edge.neighbor,
    purpose: text(edge.purpose),
    conditions: text(edge.conditions),
    evidence: edge.evidence.map(item => ({ url: item.url, summary: text(item.summary), verifiedOn: item.verifiedOn })),
  }));
  return new Response(JSON.stringify({ slug, lang, relationships }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
