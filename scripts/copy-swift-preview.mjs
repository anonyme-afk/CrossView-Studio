// Copies the Swift preview explainer page next to the compiled main process
// (tsc only emits .js, not static assets).
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('electron/services/swift-preview');
const dest = path.resolve('dist-electron/services/swift-preview');
fs.mkdirSync(dest, { recursive: true });
fs.cpSync(src, dest, { recursive: true });
console.log('swift-preview copié vers dist-electron/services/swift-preview');
