import type { FileNode } from '../lib/bridge';

export function fileLanguage(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'dart':
      return 'dart';
    case 'ts':
      return 'typescript';
    case 'tsx':
      return 'typescript';
    case 'js':
    case 'jsx':
      return 'javascript';
    case 'json':
      return 'json';
    case 'yaml':
    case 'yml':
      return 'yaml';
    case 'md':
      return 'markdown';
    case 'xml':
    case 'plist':
    case 'storyboard':
      return 'xml';
    case 'css':
      return 'css';
    case 'html':
      return 'html';
    case 'kt':
    case 'gradle':
      return 'kotlin';
    case 'java':
      return 'java';
    case 'swift':
      return 'swift';
    case 'sh':
      return 'shell';
    default:
      return 'plaintext';
  }
}

export function shortPath(p: string, root?: string | null): string {
  if (root && p.startsWith(root)) {
    return p.slice(root.length).replace(/^[\\/]/, '') || p;
  }
  return p;
}

export function findNode(root: FileNode | null, target: string): FileNode | null {
  if (!root) return null;
  if (root.path === target) return root;
  for (const child of root.children ?? []) {
    const found = findNode(child, target);
    if (found) return found;
  }
  return null;
}

export function flattenFiles(node: FileNode | null, acc: FileNode[] = []): FileNode[] {
  if (!node) return acc;
  if (node.kind === 'file') acc.push(node);
  for (const child of node.children ?? []) flattenFiles(child, acc);
  return acc;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export const DEVICES = [
  { id: 'iphone-16-pro', label: 'iPhone 16 Pro', w: 402, h: 874, notch: 'island' as const },
  { id: 'iphone-16', label: 'iPhone 16', w: 393, h: 852, notch: 'island' as const },
  { id: 'iphone-se', label: 'iPhone SE (3e)', w: 375, h: 667, notch: 'home' as const },
  { id: 'pixel-9', label: 'Pixel 9', w: 412, h: 916, notch: 'punch' as const },
  { id: 'pixel-7', label: 'Pixel 7', w: 412, h: 892, notch: 'punch' as const },
];

export type DevicePreset = (typeof DEVICES)[number];
