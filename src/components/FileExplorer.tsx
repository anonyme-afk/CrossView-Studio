import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  File,
  FileCode2,
  FileJson,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/bridge';
import type { FileNode } from '../lib/bridge';
import type { Ide } from '../hooks/useIde';

function iconFor(name: string) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'dart' || ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'jsx')
    return <FileCode2 size={13} className="text-accent-400" />;
  if (ext === 'json') return <FileJson size={13} className="text-warn" />;
  if (ext === 'md' || ext === 'txt') return <FileText size={13} className="text-ink-300" />;
  return <File size={13} className="text-ink-400" />;
}

interface ExplorerProps {
  ide: Ide;
}

export function FileExplorer({ ide }: ExplorerProps) {
  const [tree, setTree] = useState<FileNode | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ parent: string; kind: 'file' | 'directory' } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    if (!ide.root || !window.crossView) {
      setTree(null);
      return;
    }
    const result = await api().workspace.tree(ide.root);
    setTree(result);
    setExpanded((prev) => {
      const next = new Set(prev);
      next.add(ide.root!);
      // Auto-expand the usual entry folders on first load.
      for (const entry of result.children ?? []) {
        if (entry.kind === 'directory' && ['lib', 'src', 'app', 'android', 'ios'].includes(entry.name)) {
          next.add(entry.path);
        }
      }
      return next;
    });
  }, [ide.root, ide.treeVersion]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const parentForNew = useMemo(() => {
    if (!selected) return ide.root;
    const node = findInTree(tree, selected);
    if (!node) return ide.root;
    return node.kind === 'directory' ? node.path : node.path.replace(/[\\/][^\\/]+$/, '');
  }, [selected, tree, ide.root]);

  const commitDraft = async () => {
    if (!draft.trim()) {
      setCreating(null);
      setRenaming(null);
      return;
    }
    if (creating) await ide.createEntry(creating.parent, draft.trim(), creating.kind);
    if (renaming) await ide.renameEntry(renaming, draft.trim());
    setCreating(null);
    setRenaming(null);
    setDraft('');
  };

  return (
    <aside className="panel flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-ink-700 px-3 no-select">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-300">
          Explorateur
        </span>
        <div className="flex items-center gap-1">
          <IconBtn title="Nouveau fichier" onClick={() => { setCreating({ parent: parentForNew ?? ide.root!, kind: 'file' }); setDraft(''); }} disabled={!ide.root}>
            <FilePlus size={13} />
          </IconBtn>
          <IconBtn title="Nouveau dossier" onClick={() => { setCreating({ parent: parentForNew ?? ide.root!, kind: 'directory' }); setDraft(''); }} disabled={!ide.root}>
            <FolderPlus size={13} />
          </IconBtn>
          <IconBtn title="Rafraîchir" onClick={() => void load()} disabled={!ide.root}>
            <RefreshCw size={13} />
          </IconBtn>
        </div>
      </div>

      {!ide.root ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <FolderOpen size={26} className="text-ink-500" />
          <p className="text-xs leading-relaxed text-ink-400">
            Aucun dossier ouvert.
            <br />
            Utilisez <span className="text-ink-200">Ouvrir un dossier</span> pour charger un projet Flutter ou React Native.
          </p>
        </div>
      ) : (
        <>
          <div className="shrink-0 px-2 py-1.5">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrer les fichiers…"
              className="w-full rounded border border-ink-700 bg-ink-850 px-2 py-1 text-[11px] text-ink-200 outline-none placeholder:text-ink-500 focus:border-accent-600"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-auto py-1 text-[12.5px]">
            {tree?.children?.map((node) => (
              <TreeNode
                key={node.path}
                node={node}
                depth={0}
                expanded={expanded}
                selected={selected}
                activeFile={ide.activePath}
                filter={filter}
                onToggle={toggle}
                onSelect={(n) => {
                  setSelected(n.path);
                  if (n.kind === 'file') void ide.openFile(n.path, n.name);
                  else toggle(n.path);
                }}
                renaming={renaming}
                creating={creating}
                draft={draft}
                setDraft={setDraft}
                commitDraft={commitDraft}
                onRename={(path) => {
                  setRenaming(path);
                  setDraft(path.split(/[\\/]/).pop() ?? '');
                }}
                onDelete={(path) => void ide.removeEntry(path)}
              />
            ))}
          </div>
          <div className="shrink-0 border-t border-ink-700 px-3 py-1.5 text-[10px] text-ink-500">
            {ide.project?.detail ?? 'Projet'} · {ide.project?.name ?? ''}
          </div>
        </>
      )}
    </aside>
  );
}

function IconBtn({
  children,
  title,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="rounded p-1 text-ink-300 transition-colors hover:bg-ink-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

interface TreeProps {
  node: FileNode;
  depth: number;
  expanded: Set<string>;
  selected: string | null;
  activeFile: string | null;
  filter: string;
  onToggle: (path: string) => void;
  onSelect: (node: FileNode) => void;
  renaming: string | null;
  creating: { parent: string; kind: 'file' | 'directory' } | null;
  draft: string;
  setDraft: (v: string) => void;
  commitDraft: () => void;
  onRename: (path: string) => void;
  onDelete: (path: string) => void;
}

function TreeNode(props: TreeProps) {
  const { node, depth, expanded, selected, activeFile, filter, onSelect } = props;
  const isOpen = expanded.has(node.path);
  const matches =
    !filter || node.name.toLowerCase().includes(filter.toLowerCase()) ||
    (node.children ?? []).some((c) => c.name.toLowerCase().includes(filter.toLowerCase()));
  if (!matches && node.kind === 'file') return null;

  const isActive = activeFile === node.path;
  const isSelected = selected === node.path;

  return (
    <div>
      <div
        className={`group flex cursor-pointer items-center gap-1 pr-1 ${
          isActive
            ? 'bg-accent-600/15 text-accent-400'
            : isSelected
              ? 'bg-ink-700/70 text-ink-100'
              : 'text-ink-200 hover:bg-ink-800'
        }`}
        style={{ paddingLeft: depth * 12 + 6, height: 24 }}
        onClick={() => onSelect(node)}
        onDoubleClick={() => props.onRename(node.path)}
      >
        {node.kind === 'directory' ? (
          isOpen ? (
            <ChevronDown size={12} className="shrink-0 text-ink-400" />
          ) : (
            <ChevronRight size={12} className="shrink-0 text-ink-400" />
          )
        ) : (
          <span className="w-3 shrink-0" />
        )}
        {node.kind === 'directory' ? (
          isOpen ? (
            <FolderOpen size={13} className="shrink-0 text-accent-500" />
          ) : (
            <Folder size={13} className="shrink-0 text-accent-500/80" />
          )
        ) : (
          iconFor(node.name)
        )}
        {props.renaming === node.path ? (
          <input
            autoFocus
            value={props.draft}
            onChange={(e) => props.setDraft(e.target.value)}
            onBlur={() => void props.commitDraft()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void props.commitDraft();
              if (e.key === 'Escape') props.setDraft('');
            }}
            onClick={(e) => e.stopPropagation()}
            className="min-w-0 flex-1 rounded border border-accent-600 bg-ink-950 px-1 text-[12px] outline-none"
          />
        ) : (
          <span className="truncate">{node.name}</span>
        )}
        <div className="ml-auto hidden items-center gap-0.5 group-hover:flex">
          <button
            type="button"
            title="Renommer"
            onClick={(e) => {
              e.stopPropagation();
              props.onRename(node.path);
            }}
            className="rounded p-0.5 text-ink-400 hover:bg-ink-600 hover:text-white"
          >
            <Pencil size={11} />
          </button>
          <button
            type="button"
            title="Supprimer"
            onClick={(e) => {
              e.stopPropagation();
              props.onDelete(node.path);
            }}
            className="rounded p-0.5 text-ink-400 hover:bg-danger/20 hover:text-danger"
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      {props.creating && props.creating.parent === node.path && (
        <div className="flex items-center gap-1 py-0.5" style={{ paddingLeft: (depth + 1) * 12 + 6 }}>
          {props.creating.kind === 'directory' ? (
            <Folder size={13} className="text-accent-500" />
          ) : (
            <File size={13} className="text-ink-400" />
          )}
          <input
            autoFocus
            value={props.draft}
            placeholder={props.creating.kind === 'directory' ? 'nom-du-dossier' : 'nom-du-fichier.dart'}
            onChange={(e) => props.setDraft(e.target.value)}
            onBlur={() => void props.commitDraft()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void props.commitDraft();
              if (e.key === 'Escape') props.setDraft('');
            }}
            className="min-w-0 flex-1 rounded border border-accent-600 bg-ink-950 px-1 text-[12px] text-ink-100 outline-none"
          />
        </div>
      )}

      {node.kind === 'directory' &&
        isOpen &&
        node.children?.map((child) => (
          <TreeNode
            key={child.path}
            {...props}
            node={child}
            depth={depth + 1}
          />
        ))}
    </div>
  );
}

function findInTree(root: FileNode | null, target: string): FileNode | null {
  if (!root) return null;
  if (root.path === target) return root;
  for (const child of root.children ?? []) {
    const found = findInTree(child, target);
    if (found) return found;
  }
  return null;
}
