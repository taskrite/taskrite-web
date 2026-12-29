import { normalizeCodeLanguage } from './messageFormatting';

export type CodeToken = { text: string; className: string };

const words = (list: string): ReadonlySet<string> => new Set(list.split(' '));

// A Map, because the language comes from the message and may be any string ("constructor").
const CODE_KEYWORDS = new Map<string, ReadonlySet<string>>(
  Object.entries({
    sql: words(
      'select from where join inner left right insert update delete into values set create alter drop table and or not null is as on group by order having',
    ),
    js: words(
      'const let var function return async await import export from if else for while new class extends true false null undefined',
    ),
    ts: words(
      'const let var function return async await import export from if else for while new class extends interface type implements public private protected readonly true false null undefined',
    ),
    cs: words(
      'public private protected class async await using namespace return new var string int bool void true false null',
    ),
    java: words(
      'public private protected class static void new extends implements return import package String int boolean true false null',
    ),
    json: words('true false null'),
    html: words('html head body div span section article button input script style class id'),
    css: words('display flex grid color background border padding margin font position absolute relative fixed'),
    bash: words('echo cd ls npm git mkdir touch export if then fi for do done'),
  }),
);

const NO_KEYWORDS: ReadonlySet<string> = new Set();

// Whitespace, operators, quoted strings and line comments each become a token; everything between them is a word.
const TOKEN_SEPARATORS = /(\s+|[()[\]{}.,;:+\-*/=<>!&|]+|"[^"\n]*"|'[^'\n]*'|`[^`\n]*`|\/\/[^\n]*|#[^\n]*)/g;

function tokenClass(token: string, language: string, keywords: ReadonlySet<string>): string {
  if (/^(['"`]).*\1$/.test(token)) return 'text-emerald-700 dark:text-emerald-300';
  if (/^\d+(?:\.\d+)?$/.test(token)) return 'text-amber-700 dark:text-amber-300';
  if (/^\/\/|^#|^\/\*/.test(token)) return 'text-tr-text-tertiary';
  if (keywords.has(token.toLowerCase())) return 'text-blue-700 dark:text-sky-300';
  if (language === 'json' && /^"[^"]+"\s*:?$/.test(token)) return 'text-violet-700 dark:text-violet-300';
  if (language === 'html' && /^<\/?[A-Za-z]/.test(token)) return 'text-rose-700 dark:text-rose-300';
  return '';
}

/** Splits code into coloured pieces; the text of all tokens together is exactly the input. */
export function highlightCode(content: string, rawLanguage: string): CodeToken[] {
  const language = normalizeCodeLanguage(rawLanguage);
  const keywords = CODE_KEYWORDS.get(language) ?? NO_KEYWORDS;
  return content
    .split(TOKEN_SEPARATORS)
    .filter(Boolean)
    .map(text => ({ text, className: tokenClass(text, language, keywords) }));
}
