import { loadReport, publicProject, reportYears } from '../../../components/report/context.mjs';

export const getStaticPaths = () => reportYears().map((year) => ({ params: { year } }));

export async function GET({ params }) {
  const r = await loadReport(params.year);
  return new Response(JSON.stringify({
    year: r.year, period: r.period, collectedAt: r.collectedAt, projects: r.projects.map(publicProject),
  }), { headers: { 'Content-Type': 'application/json' } });
}
