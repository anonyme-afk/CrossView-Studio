// Copies the Monaco distribution into public/monaco so the editor loads
// from disk (offline-first, no CDN dependency, CSP-friendly).
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('node_modules/monaco-editor/min/vs');
const dest = path.resolve('public/monaco/vs');

if (!fs.existsSync(src)) {
  console.error('monaco-editor introuvable : lancez npm install');
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log(`Monaco copié vers ${path.relative(process.cwd(), dest)}`);
