import { useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { FileCode2, Save, X } from 'lucide-react';
import type { Ide } from '../hooks/useIde';
import { fileLanguage, shortPath } from '../lib/utils';

export function CodeEditor({ ide }: { ide: Ide }) {
  const active = ide.openFiles.find((f) => f.path === ide.activePath) ?? null;

  // Ctrl+S / Ctrl+Shift+S keybindings.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (e.shiftKey) void ide.saveAll();
        else void ide.saveFile();
      } else if (key === 'r' && e.shiftKey) {
        // Ctrl+Shift+R: manual hot reload of both previews.
        e.preventDefault();
        ide.reloadNow();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [ide]);

  return (
    <section className="panel flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-ink-700 bg-ink-850 no-select">
        {ide.openFiles.length === 0 && (
          <div className="flex items-center gap-2 px-3 text-[11px] text-ink-500">
            <FileCode2 size={13} /> Aucun fichier ouvert
          </div>
        )}
        {ide.openFiles.map((file) => {
          const isActive = file.path === ide.activePath;
          return (
            <div
              key={file.path}
              onClick={() => ide.setActivePath(file.path)}
              className={`group flex max-w-52 shrink-0 cursor-pointer items-center gap-1.5 border-r border-ink-700 px-3 text-[11.5px] ${
                isActive
                  ? 'border-b border-b-accent-500 bg-ink-900 text-ink-100'
                  : 'text-ink-400 hover:bg-ink-800 hover:text-ink-200'
              }`}
              title={file.path}
            >
              <span className="truncate">{file.name}</span>
              {file.dirty && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  ide.closeFile(file.path);
                }}
                className="rounded p-0.5 opacity-0 hover:bg-ink-600 group-hover:opacity-100"
                aria-label={`Fermer ${file.name}`}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
        <div className="ml-auto flex shrink-0 items-center gap-1 px-2">
          <button
            type="button"
            onClick={() => void ide.saveFile()}
            disabled={!active?.dirty}
            title="Sauvegarder (Ctrl+S)"
            className="rounded p-1 text-ink-300 hover:bg-ink-700 hover:text-white disabled:opacity-30"
          >
            <Save size={13} />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {active ? (
          <Editor
            path={active.path}
            language={fileLanguage(active.name)}
            value={active.content}
            theme="crossview-dark"
            onChange={(value) => ide.updateFileContent(active.path, value ?? '')}
            options={{
              fontSize: 13,
              fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
              minimap: { enabled: true, scale: 0.8 },
              smoothScrolling: true,
              cursorBlinking: 'smooth',
              autoIndent: 'full',
              formatOnType: true,
              tabSize: 2,
              scrollBeyondLastLine: false,
              padding: { top: 8 },
              renderWhitespace: 'selection',
              bracketPairColorization: { enabled: true },
              wordWrap: 'on',
            }}
            loading={
              <div className="flex h-full items-center justify-center text-xs text-ink-500">
                Chargement de l'éditeur…
              </div>
            }
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
            <FileCode2 size={30} className="text-ink-600" />
            <div className="text-xs text-ink-400">
              Ouvrez un fichier depuis l'explorateur
              <br />
              pour commencer l'édition.
            </div>
            {ide.root && (
              <div className="rounded border border-ink-700 bg-ink-850 px-3 py-2 text-left font-mono text-[11px] text-ink-500">
                {shortPath(ide.root)}
                {ide.project?.kind === 'flutter' && ' / lib/main.dart'}
                {(ide.project?.kind === 'expo' || ide.project?.kind === 'react-native') && ' / App.tsx'}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex h-6 shrink-0 items-center gap-3 border-t border-ink-700 bg-ink-850 px-3 text-[10px] text-ink-400 no-select">
        {active ? (
          <>
            <span className="truncate">{shortPath(active.path, ide.root)}</span>
            <span className="ml-auto">{fileLanguage(active.name)}</span>
            <span>UTF-8</span>
            <span>LF</span>
            <span className={active.dirty ? 'text-warn' : 'text-ok'}>
              {active.dirty ? 'Modifié' : 'Sauvegardé'}
            </span>
          </>
        ) : (
          <span>Prêt</span>
        )}
      </div>
    </section>
  );
}
