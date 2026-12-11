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
  // iPhone family (logical points, notch style)
  { id: 'iphone-17-pro-max', label: 'iPhone 17 Pro Max', w: 440, h: 956, notch: 'island' as const },
  { id: 'iphone-17-pro', label: 'iPhone 17 Pro', w: 402, h: 874, notch: 'island' as const },
  { id: 'iphone-17', label: 'iPhone 17', w: 402, h: 874, notch: 'island' as const },
  { id: 'iphone-air', label: 'iPhone Air', w: 420, h: 912, notch: 'island' as const },
  { id: 'iphone-16-pro-max', label: 'iPhone 16 Pro Max', w: 440, h: 956, notch: 'island' as const },
  { id: 'iphone-16-pro', label: 'iPhone 16 Pro', w: 402, h: 874, notch: 'island' as const },
  { id: 'iphone-16-plus', label: 'iPhone 16 Plus', w: 430, h: 932, notch: 'island' as const },
  { id: 'iphone-16', label: 'iPhone 16', w: 393, h: 852, notch: 'island' as const },
  { id: 'iphone-15-pro-max', label: 'iPhone 15 Pro Max', w: 430, h: 932, notch: 'island' as const },
  { id: 'iphone-15-pro', label: 'iPhone 15 Pro', w: 393, h: 852, notch: 'island' as const },
  { id: 'iphone-15', label: 'iPhone 15', w: 393, h: 852, notch: 'island' as const },
  { id: 'iphone-14-pro-max', label: 'iPhone 14 Pro Max', w: 430, h: 932, notch: 'island' as const },
  { id: 'iphone-14', label: 'iPhone 14', w: 390, h: 844, notch: 'notch' as const },
  { id: 'iphone-13-mini', label: 'iPhone 13 mini', w: 375, h: 812, notch: 'notch' as const },
  { id: 'iphone-13', label: 'iPhone 13', w: 390, h: 844, notch: 'notch' as const },
  { id: 'iphone-12-pro', label: 'iPhone 12 Pro', w: 390, h: 844, notch: 'notch' as const },
  { id: 'iphone-11', label: 'iPhone 11', w: 414, h: 896, notch: 'notch' as const },
  { id: 'iphone-xr', label: 'iPhone XR', w: 414, h: 896, notch: 'notch' as const },
  { id: 'iphone-x', label: 'iPhone X', w: 375, h: 812, notch: 'notch' as const },
  { id: 'iphone-8-plus', label: 'iPhone 8 Plus', w: 414, h: 736, notch: 'home' as const },
  { id: 'iphone-8', label: 'iPhone 8', w: 375, h: 667, notch: 'home' as const },
  { id: 'iphone-se-3', label: 'iPhone SE (3e)', w: 375, h: 667, notch: 'home' as const },
  // Android reference sizes
  { id: 'pixel-9-pro', label: 'Pixel 9 Pro', w: 412, h: 916, notch: 'punch' as const },
  { id: 'pixel-9', label: 'Pixel 9', w: 412, h: 916, notch: 'punch' as const },
  { id: 'pixel-8', label: 'Pixel 8', w: 412, h: 915, notch: 'punch' as const },
  { id: 'pixel-7', label: 'Pixel 7', w: 412, h: 892, notch: 'punch' as const },
  { id: 'galaxy-s24', label: 'Galaxy S24', w: 360, h: 780, notch: 'punch' as const },
];

export type DevicePreset = (typeof DEVICES)[number];
