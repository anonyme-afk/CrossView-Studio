// Monaco: register the Dart language (Monarch tokenizer) on top of the
// built-in TS/JS/JSON/YAML/XML grammars, and configure the dark theme.

type Monaco = typeof import('monaco-editor');
let configured = false;

const dartLanguage = {
  defaultToken: '',
  tokenPostfix: '.dart',
  keywords: [
    'abstract', 'as', 'assert', 'async', 'await', 'base', 'break', 'case', 'catch', 'class',
    'const', 'continue', 'covariant', 'default', 'deferred', 'do', 'dynamic', 'else', 'enum',
    'export', 'extends', 'extension', 'external', 'factory', 'false', 'final', 'finally', 'for',
    'Function', 'get', 'hide', 'if', 'implements', 'import', 'in', 'interface', 'is', 'late',
    'library', 'mixin', 'new', 'null', 'on', 'operator', 'part', 'required', 'rethrow', 'return',
    'sealed', 'set', 'show', 'static', 'super', 'switch', 'sync', 'this', 'throw', 'true', 'try',
    'typedef', 'var', 'void', 'when', 'while', 'with', 'yield',
  ],
  typeKeywords: [
    'int', 'double', 'num', 'bool', 'String', 'List', 'Map', 'Set', 'Object', 'Future', 'Stream',
    'Widget', 'BuildContext', 'State', 'StatefulWidget', 'StatelessWidget', 'Iterable',
  ],
  operators: ['=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=', '&&', '||', '++', '--', '+', '-', '*', '/', '&', '|', '^', '%', '<<', '>>', '>>>', '+=', '-=', '*=', '/=', '&=', '|=', '^=', '~/='],
  tokenizer: {
    root: [
      [/[a-zA-Z_]\w*/, {
        cases: {
          '@typeKeywords': 'type',
          '@keywords': 'keyword',
          '@default': 'identifier',
        },
      }],
      { include: 'whitespace' },
      [/@\w+/, 'annotation'],
      [/\$\{?[a-zA-Z_]\w*\}?/, 'variable'],
      [/\d+\.\d+([eE][-+]?\d+)?/, 'number.float'],
      [/\d+/, 'number'],
      [/[{}()[\]]/, '@brackets'],
      [/[<>](?!@symbols)/, '@brackets'],
      [/@operators/, 'operator'],
      [/[;,.]/, 'delimiter'],
      [/"([^"\\]|\\.)*$/, 'string.invalid'],
      [/'([^'\\]|\\.)*$/, 'string.invalid'],
      [/"/, 'string', '@string_double'],
      [/'/, 'string', '@string_single'],
      [/\/\/.*$/, 'comment'],
      [/\/\*\*/, 'comment.doc', '@comment_doc'],
      [/\/\*/, 'comment', '@comment'],
    ],
    whitespace: [[[/[ \t\r\n]+/, '']]],
    comment: [
      [/[^/*]+/, 'comment'],
      [/\*\//, 'comment', '@pop'],
      [/[/*]/, 'comment'],
    ],
    comment_doc: [
      [/[^/*]+/, 'comment.doc'],
      [/\*\//, 'comment.doc', '@pop'],
      [/[/*]/, 'comment.doc'],
    ],
    string_double: [
      [/[^\\$"]+/, 'string'],
      [/@[a-zA-Z_]\w*/, 'variable'],
      [/\$\{?[a-zA-Z_]\w*\}?/, 'variable'],
      [/\\./, 'string.escape'],
      [/"/, 'string', '@pop'],
    ],
    string_single: [
      [/[^\\$']+/, 'string'],
      [/@[a-zA-Z_]\w*/, 'variable'],
      [/\$\{?[a-zA-Z_]\w*\}?/, 'variable'],
      [/\\./, 'string.escape'],
      [/'/, 'string', '@pop'],
    ],
  },
};

export function setupMonaco() {
  if (configured) return;
  configured = true;
  void import('@monaco-editor/react').then((mod) => {
    // Load Monaco from the bundled copy instead of the default CDN.
    mod.loader.config({ paths: { vs: './monaco/vs' } });
    mod.loader.init().then((monaco: Monaco) => {
      if (!monaco.languages.getLanguages().some((l: { id: string }) => l.id === 'dart')) {
        monaco.languages.register({ id: 'dart', extensions: ['.dart'] });
        monaco.languages.setMonarchTokensProvider('dart', dartLanguage as never);
        monaco.languages.setLanguageConfiguration('dart', {
          comments: { lineComment: '//', blockComment: ['/*', '*/'] },
          brackets: [
            ['{', '}'],
            ['[', ']'],
            ['(', ')'],
          ],
          autoClosingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: "'", close: "'" },
            { open: '"', close: '"' },
          ],
        });
      }
      monaco.editor.defineTheme('crossview-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: 'keyword', foreground: '7dc4e4' },
          { token: 'type', foreground: 'e8b14c' },
          { token: 'annotation', foreground: 'e8b14c' },
          { token: 'variable', foreground: 'f0a6ca' },
          { token: 'string', foreground: 'a5d6a7' },
          { token: 'comment', foreground: '5b6a7d', fontStyle: 'italic' },
        ],
        colors: {
          'editor.background': '#0d1117',
          'editorGutter.background': '#0d1117',
          'editor.lineHighlightBackground': '#151b2455',
          'editorIndentGuide.background1': '#1c2430',
          'editor.selectionBackground': '#22b8cf33',
          'editorWidget.background': '#11161d',
          'editorWidget.border': '#273140',
        },
      });
    });
  });
}
