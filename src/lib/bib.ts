// A small BibTeX reader for the site's own papers.bib.
// Handles @type{key, field = {braced} | "quoted" | bare, ...}, nested braces,
// % comment lines, and the LaTeX that shows up in titles and names.

export interface BibEntry {
  type: string;
  key: string;
  /** Field values with LaTeX converted to plain text. Keys are lower-case. */
  fields: Record<string, string>;
  /** Field values exactly as written, in source order (for re-emitting BibTeX). */
  raw: [name: string, value: string][];
}

export class BibError extends Error {}

/** Fields kept as written: names are split later, links must not be touched. */
const VERBATIM = new Set(['author', 'editor', 'url', 'doi', 'pdf', 'code', 'slides', 'video', 'poster', 'data', 'preview', 'arxiv', 'scholar_id', 'website']);

function lineOf(src: string, pos: number) {
  return src.slice(0, pos).split('\n').length;
}

/** Returns the index just past the brace that closes the one at `open`. */
function skipBraced(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i + 1;
  }
  throw new BibError(`Unclosed "{" starting on line ${lineOf(src, open)} of papers.bib`);
}

export function parseBib(src: string): BibEntry[] {
  const entries: BibEntry[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '%') { // comment to end of line
      const nl = src.indexOf('\n', i);
      i = nl === -1 ? src.length : nl + 1;
      continue;
    }
    if (c !== '@') { i++; continue; }

    const head = /^@\s*([A-Za-z]+)\s*\{/.exec(src.slice(i));
    if (!head) throw new BibError(`Malformed entry on line ${lineOf(src, i)} of papers.bib`);
    const type = head[1].toLowerCase();
    const open = i + head[0].length - 1;
    const end = skipBraced(src, open);
    const body = src.slice(open + 1, end - 1);
    const startLine = lineOf(src, i);
    i = end;
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;

    const comma = body.indexOf(',');
    const key = (comma === -1 ? body : body.slice(0, comma)).trim();
    if (!key) throw new BibError(`Entry on line ${startLine} of papers.bib has no key`);

    const raw: [string, string][] = [];
    let j = comma === -1 ? body.length : comma + 1;
    while (j < body.length) {
      const m = /^[\s,]*([A-Za-z][\w:-]*)\s*=\s*/.exec(body.slice(j));
      if (!m) {
        if (body.slice(j).trim().replace(/,/g, '') === '') break;
        throw new BibError(`Cannot read a field in "${key}" (line ${startLine} of papers.bib)`);
      }
      const name = m[1].toLowerCase();
      j += m[0].length;
      let value: string;
      if (body[j] === '{') {
        const close = skipBraced(body, j);
        value = body.slice(j + 1, close - 1);
        j = close;
      } else if (body[j] === '"') {
        let k = j + 1, depth = 0;
        for (; k < body.length; k++) {
          if (body[k] === '\\') { k++; continue; }
          if (body[k] === '{') depth++;
          else if (body[k] === '}') depth--;
          else if (body[k] === '"' && depth === 0) break;
        }
        value = body.slice(j + 1, k);
        j = k + 1;
      } else {
        const m2 = /^[^,]*/.exec(body.slice(j))!;
        value = m2[0].trim();
        j += m2[0].length;
      }
      raw.push([name, value.trim()]);
    }

    const fields: Record<string, string> = {};
    for (const [name, value] of raw) {
      if (name in fields) throw new BibError(`"${key}" has the field "${name}" twice`);
      fields[name] = VERBATIM.has(name) ? value : latexToText(value);
    }
    if (entries.some((e) => e.key === key)) throw new BibError(`Duplicate BibTeX key "${key}"`);
    entries.push({ type, key, fields, raw });
  }
  return entries;
}

const ACCENTS: Record<string, string> = {
  "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃',
  '=': '̄', '.': '̇', 'u': '̆', 'v': '̌', 'H': '̋', 'c': '̧',
};
const SYMBOLS: Record<string, string> = {
  '\\&': '&', '\\%': '%', '\\$': '$', '\\#': '#', '\\_': '_',
  '\\ss': 'ß', '\\o': 'ø', '\\O': 'Ø', '\\ae': 'æ', '\\AE': 'Æ', '\\aa': 'å', '\\AA': 'Å', '\\l': 'ł', '\\L': 'Ł',
};

export function latexToText(s: string): string {
  return s
    .replace(/\\([`'^"~=.]|[uvHc](?=[\s{]))\s*\{?\\?([A-Za-z])\}?/g, (_, acc: string, ch: string) => ch + ACCENTS[acc])
    .replace(/\\(?:&|%|\$|#|_|ss|o|O|ae|AE|aa|AA|l|L)(?![A-Za-z])/g, (m) => SYMBOLS[m] ?? m)
    .replace(/\\(?:emph|textit|textbf|mathrm|text)\{([^{}]*)\}/g, '$1')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/~/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .normalize('NFC')
    .trim();
}

export interface Person { first: string; last: string; }

/** Splits a BibTeX name list ("Last, First and First Last ..."). */
export function parseNames(value: string): Person[] {
  return value
    .split(/\s+and\s+(?![^{]*\})/)
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => {
      if (n.includes(',')) {
        const [last, first = ''] = n.split(',', 2);
        return { last: latexToText(last), first: latexToText(first) };
      }
      const parts = latexToText(n).split(' ');
      return { last: parts.pop() ?? '', first: parts.join(' ') };
    });
}

/** Re-emits an entry as BibTeX, leaving out the listed fields. */
export function toBibtex(e: BibEntry, omit: ReadonlySet<string>): string {
  const kept = e.raw.filter(([name]) => !omit.has(name));
  const width = Math.max(...kept.map(([n]) => n.length));
  const lines = kept.map(([n, v]) => `  ${n.padEnd(width)} = {${v}}`);
  return `@${e.type}{${e.key},\n${lines.join(',\n')}\n}`;
}
