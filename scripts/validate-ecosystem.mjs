import fs from 'node:fs';
import { loadProjectDocuments } from './lib.mjs';
import { validateEcosystem } from '../src/lib/ecosystem.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../data/ecosystem.json', import.meta.url), 'utf8'));
const errors = validateEcosystem(data, loadProjectDocuments());
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`Validated ecosystem: ${Object.keys(data.projects).length} projects, ${data.relationships.length} relationships.`);
