import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { FileNode, FileOperationResult, ProjectInfo, ProjectKind } from '../shared/types';

const IGNORED = new Set([
  'node_modules',
  '.git',
  '.dart_tool',
  'build',
  'dist',
  'dist-electron',
  '.expo',
  '.idea',
  '.gradle',
  'Pods',
  '.venv',
  '__pycache__',
  'release',
  'coverage',
]);

const MAX_TREE_ENTRIES = 6000;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  '.dart', '.ts', '.tsx', '.js', '.jsx', '.json', '.yaml', '.yml', '.md', '.txt', '.xml',
  '.gradle', '.kt', '.java', '.swift', '.m', '.h', '.plist', '.css', '.scss', '.html',
  '.sql', '.sh', '.bat', '.ps1', '.env', '.toml', '.ini', '.cfg', '.gitignore', '.properties',
  '.pbxproj', '.xcconfig', '.storyboard', '.svg', '.csv', '.lock',
]);

export async function readTree(root: string): Promise<FileNode> {
  let count = 0;
  const walk = async (dir: string, depth: number): Promise<FileNode[]> => {
    if (depth > 12 || count > MAX_TREE_ENTRIES) return [];
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    const nodes: FileNode[] = [];
    for (const entry of entries.sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    })) {
      if (IGNORED.has(entry.name) || entry.name.endsWith('.tmp')) continue;
      if (++count > MAX_TREE_ENTRIES) break;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: full,
          kind: 'directory',
          children: await walk(full, depth + 1),
        });
      } else if (entry.isFile()) {
        nodes.push({ name: entry.name, path: full, kind: 'file' });
      }
    }
    return nodes;
  };
  const children = await walk(root, 0);
  return { name: path.basename(root), path: root, kind: 'directory', children };
}

export function isProbablyText(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return TEXT_EXTENSIONS.has(ext) || path.basename(filePath).startsWith('.');
}

export async function readTextFile(filePath: string): Promise<string | null> {
  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES) return null;
    if (!isProbablyText(filePath)) return null;
    return await fsp.readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

export async function writeTextFile(filePath: string, content: string): Promise<boolean> {
  try {
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    await fsp.writeFile(filePath, content, 'utf8');
    return true;
  } catch {
    return false;
  }
}

function assertInside(root: string, target: string) {
  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Chemin hors du dossier projet');
  }
}

export async function createEntry(
  parent: string,
  name: string,
  kind: 'file' | 'directory',
): Promise<FileOperationResult> {
  try {
    if (!name.trim() || /[<>:"|?*]/.test(name)) throw new Error('Nom invalide');
    const target = path.join(parent, name);
    if (fs.existsSync(target)) throw new Error('Existe déjà');
    if (kind === 'directory') await fsp.mkdir(target, { recursive: true });
    else {
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.writeFile(target, '', 'utf8');
    }
    return { ok: true, node: { name, path: target, kind } };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function renameEntry(root: string, target: string, newName: string): Promise<FileOperationResult> {
  try {
    if (!newName.trim() || /[<>:"|?*\\/]/.test(newName)) throw new Error('Nom invalide');
    const dest = path.join(path.dirname(target), newName);
    assertInside(root, dest);
    if (fs.existsSync(dest)) throw new Error('Existe déjà');
    await fsp.rename(target, dest);
    const kind = (await fsp.stat(dest)).isDirectory() ? 'directory' : 'file';
    return { ok: true, node: { name: newName, path: dest, kind } };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function removeEntry(root: string, target: string): Promise<FileOperationResult> {
  try {
    assertInside(root, target);
    if (path.resolve(root) === path.resolve(target)) throw new Error('Impossible de supprimer la racine');
    await fsp.rm(target, { recursive: true, force: true });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/** Depth-limited search for the first matching file, to keep detection fast. */
function findFirst(
  root: string,
  match: (file: string) => boolean,
  maxDepth: number,
): string | null {
  const walk = (dir: string, depth: number): string | null => {
    if (depth > maxDepth) return null;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const entry of entries) {
      if (IGNORED.has(entry.name) || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isFile() && match(entry.name)) return path.relative(root, full);
      if (entry.isDirectory()) {
        const found = walk(full, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(root, 0);
}

export async function detectProject(root: string): Promise<ProjectInfo> {
  const has = (rel: string) => fs.existsSync(path.join(root, rel));
  const pkgPath = path.join(root, 'package.json');
  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = {};
  if (has('package.json')) {
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch {
      pkg = {};
    }
  }
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };

  let kind: ProjectKind = 'unknown';
  let detail = 'Projet non reconnu';
  let entryHint = '';
  if (has('pubspec.yaml')) {
    kind = 'flutter';
    detail = 'Flutter (Dart)';
    entryHint = has('lib/main.dart') ? 'lib/main.dart' : 'lib/';
  } else if (deps['expo']) {
    kind = 'expo';
    detail = 'React Native · Expo';
    entryHint = has('app/App.tsx') ? 'app/App.tsx' : has('App.tsx') ? 'App.tsx' : 'app/';
  } else if (deps['react-native']) {
    kind = 'react-native';
    detail = 'React Native (bare)';
    entryHint = has('App.tsx') ? 'App.tsx' : 'index.js';
  } else if (has('index.html')) {
    kind = 'static-web';
    detail = 'Maquette HTML (preview statique)';
    entryHint = 'index.html';
  } else {
    // Native projects are fully editable; their preview needs a device/emulator.
    const swiftFiles = findFirst(root, (f) => f.endsWith('.swift'), 2);
    if (swiftFiles || has('Package.swift')) {
      kind = 'swift';
      detail = 'Swift / Xcode (aperçu via simulateur requis)';
      entryHint = swiftFiles ?? 'Package.swift';
    }
  }

  return { root, name: path.basename(root), kind, detail, entryHint };
}
