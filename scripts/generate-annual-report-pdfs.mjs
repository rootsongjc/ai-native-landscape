import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportDir = path.join(root, 'data/annual-reports');

function latestYear() {
  return fs.readdirSync(reportDir)
    .map((file) => file.match(/^(\d{4})\.json$/)?.[1])
    .filter(Boolean)
    .sort()
    .at(-1);
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/opt/google/chrome/chrome',
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function startServer(year) {
  const script = [
    'import http.server, sys',
    'root = sys.argv[1]',
    'server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), lambda *args, **kwargs: http.server.SimpleHTTPRequestHandler(*args, directory=str(root), **kwargs))',
    'print(server.server_port, flush=True)',
    'server.serve_forever()',
  ].join('; ');
  const server = spawn('python3', ['-c', script, path.join(root, 'dist')], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let failure;
  let stderr = '';
  let output = '';
  server.on('error', (error) => { failure = error; });
  server.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  server.stdout.setEncoding('utf8');
  server.stdout.on('data', (chunk) => { output += chunk; });
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (failure || server.exitCode !== null || server.signalCode !== null) break;
    const port = Number(output.trim().split(/\s+/)[0]);
    if (port) {
      const baseUrl = `http://127.0.0.1:${port}`;
      try {
        const response = await fetch(`${baseUrl}/reports/${year}/print/index.html`, { signal: AbortSignal.timeout(1000) });
        await response.body?.cancel();
        if (response.ok && server.exitCode === null && server.signalCode === null) return { server, baseUrl };
      } catch {}
    }
    await wait(100);
  }
  const error = failure?.message || stderr.trim();
  server.kill();
  throw new Error(`Could not start the local HTTP server for PDF generation${error ? `: ${error}` : ''}.`);
}

function printPdf(chrome, url, output) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const result = spawnSync(chrome, [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-pdf-header-footer',
    '--virtual-time-budget=10000',
    `--print-to-pdf=${output}`,
    url,
  ], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0 || !fs.existsSync(output)) throw new Error(`Could not create ${output}`);
}

async function main() {
  const { values } = parseArgs({ options: { year: { type: 'string', default: latestYear() } } });
  const year = values.year;
  const chrome = findChrome();
  if (!chrome) throw new Error('Chrome/Chromium is required for report:pdf. Set CHROME_BIN to its executable path.');

  const { server, baseUrl } = await startServer(year);
  try {
    for (const [lang, route] of [['en', 'reports'], ['zh', 'zh/reports']]) {
      const input = path.join(root, 'dist', route, year, 'print/index.html');
      if (!fs.existsSync(input)) throw new Error(`${input} is missing. Run npm run build first.`);
      const filename = `ai-native-landscape-${year}-${lang}.pdf`;
      const publicOutput = path.join(root, 'public/reports', year, filename);
      const distOutput = path.join(root, 'dist/reports', year, filename);
      printPdf(chrome, `${baseUrl}/${route}/${year}/print/`, publicOutput);
      fs.copyFileSync(publicOutput, distOutput);
      console.log(`Generated ${path.relative(root, publicOutput)}`);
    }
  } finally {
    server.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
