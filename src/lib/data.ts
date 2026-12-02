// Loads and checks the site's data files. A mistake in a data file stops the
// build with a message that names the file and the field.
import { parse as parseYaml } from 'yaml';
import { z } from 'astro/zod';
import { marked } from 'marked';
import type { ImageMetadata } from 'astro';

import profileSrc from '../data/profile.yaml?raw';
import newsSrc from '../data/news.yaml?raw';
import bibSrc from '../data/papers.bib?raw';
import citationsJson from '../data/citations.json';
import { parseBib, parseNames, toBibtex } from './bib';

/** Renders a short Markdown string (links, emphasis) to inline HTML. */
export const md = (s: string) => marked.parseInline(s, { async: false }) as string;

function check<T extends z.ZodType>(schema: T, data: unknown, file: string): z.infer<T> {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const lines = r.error.issues.map((i) => `  - ${i.path.join('.') || '(top level)'}: ${i.message}`);
  throw new Error(`src/data/${file} is not valid:\n${lines.join('\n')}`);
}

// ---------- profile.yaml ----------
const Link = z.object({ label: z.string(), icon: z.string(), url: z.string() });
const Profile = z.object({
  name: z.string(),
  role: z.string(),
  affiliation: z.string(),
  affiliation_url: z.string().optional(),
  location: z.string().optional(),
  email: z.string(),
  tagline: z.string(),
  interests: z.array(z.string()).default([]),
  cv: z.string(),
  scholar_id: z.string().optional(),
  self: z.object({ last: z.string(), first: z.string() }),
  links: z.array(Link),
  appointments: z.array(z.object({
    role: z.string(), institution: z.string(), url: z.string().optional(),
    period: z.coerce.string(), note: z.string().optional(),
  })).default([]),
  education: z.array(z.object({
    degree: z.string(), institution: z.string(), period: z.coerce.string(), note: z.string().optional(),
    thesis: z.string().optional(), thesis_url: z.string().optional(),
  })),
  awards: z.array(z.object({
    year: z.coerce.string(), title: z.string(), org: z.string().optional(), url: z.string().optional(),
  })).default([]),
  service: z.object({
    conferences: z.array(z.string()).default([]),
    editor: z.array(z.string()).default([]),
    reviewer: z.array(z.string()).default([]),
  }),
});
export const profile = check(Profile, parseYaml(profileSrc), 'profile.yaml');

// ---------- news.yaml ----------
const NewsItem = z.object({
  date: z.string().regex(/^\d{4}-\d{2}$/, 'use YYYY-MM, e.g. 2026-04'),
  text: z.string(),
});
const rawNews = check(z.array(NewsItem), parseYaml(newsSrc), 'news.yaml');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const news = rawNews
  .map((n) => {
    const [y, m] = n.date.split('-').map(Number);
    return { ...n, label: `${MONTHS[m - 1]} ${y}`, html: md(n.text.trim()) };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

// ---------- citations.json (written by scripts/update_citations.py) ----------
const Citations = z.object({
  updated: z.string().nullable(),
  total: z.number().nullable(),
  h_index: z.number().nullable(),
  papers: z.record(z.string(), z.number()),
});
export const citations = check(Citations, citationsJson, 'citations.json');

// ---------- papers.bib ----------
export const TOPICS = {
  marl: 'Multi-agent RL',
  egt: 'Evolutionary game theory',
  decision: 'Decision making & applications',
} as const;
export type Topic = keyof typeof TOPICS;

/** Fields used only by this site; left out of the BibTeX that visitors copy. */
const SITE_ONLY = new Set([
  'abbr', 'topic', 'selected', 'tldr', 'preview', 'corresponding', 'arxiv', 'pdf', 'code',
  'slides', 'video', 'poster', 'data', 'scholar_id', 'abstract', 'note_site', 'website',
]);

const previews = import.meta.glob<ImageMetadata>('../assets/papers/*', { eager: true, import: 'default' });

export interface Author { name: string; self: boolean; }
export interface Paper {
  key: string;
  kind: 'journal' | 'conference' | 'thesis' | 'preprint' | 'other';
  title: string;
  authors: Author[];
  venue: string;
  abbr: string;
  year: number;
  details: string;
  link?: string;
  doi?: string;
  arxiv?: string;
  pdf?: string;
  code?: string;
  slides?: string;
  website?: string;
  abstract?: string;
  tldr?: string;
  topic?: Topic;
  selected: boolean;
  corresponding: boolean;
  preview?: ImageMetadata;
  bibtex: string;
  citations?: number;
}

const truthy = (v?: string) => v !== undefined && /^(true|yes|1)$/i.test(v.trim());

function toPaper(e: ReturnType<typeof parseBib>[number], index: number): Paper & { index: number } {
  const f = e.fields;
  const where = `papers.bib entry "${e.key}"`;
  if (!f.title) throw new Error(`${where} has no title`);
  if (!f.author) throw new Error(`${where} has no author`);
  const year = Number.parseInt(f.year ?? '', 10);
  if (!year) throw new Error(`${where} has no year`);
  if (f.topic && !(f.topic in TOPICS)) {
    throw new Error(`${where}: topic must be one of ${Object.keys(TOPICS).join(', ')} (got "${f.topic}")`);
  }
  let preview: ImageMetadata | undefined;
  if (f.preview) {
    preview = previews[`../assets/papers/${f.preview}`];
    if (!preview) throw new Error(`${where}: preview image src/assets/papers/${f.preview} not found`);
  }

  const self = profile.self;
  const authors = parseNames(f.author).map((p) => ({
    name: [p.first, p.last].filter(Boolean).join(' '),
    self: p.last === self.last && p.first.startsWith(self.first),
  }));

  const kind: Paper['kind'] =
    e.type === 'article' ? 'journal'
    : e.type === 'inproceedings' || e.type === 'conference' ? 'conference'
    : e.type === 'phdthesis' || e.type === 'mastersthesis' ? 'thesis'
    : e.type === 'unpublished' || e.type === 'misc' ? (f.arxiv ? 'preprint' : 'other')
    : 'other';
  const thesisVenue = kind === 'thesis'
    ? `${e.type === 'phdthesis' ? 'PhD' : 'Master’s'} thesis${f.school ? `, ${f.school}` : ''}`
    : undefined;
  const venue = f.journal ?? f.booktitle ?? thesisVenue ?? (f.arxiv ? 'arXiv preprint' : f.publisher ?? '');
  const details = [
    f.volume && (f.number ? `${f.volume}(${f.number})` : f.volume),
    f.pages,
  ].filter(Boolean).join(', ');

  const doi = f.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
  const link = f.url ?? (doi ? `https://doi.org/${doi}` : f.arxiv ? `https://arxiv.org/abs/${f.arxiv}` : undefined);

  return {
    index,
    key: e.key,
    kind,
    title: f.title,
    authors,
    venue,
    abbr: f.abbr ?? '',
    year,
    details,
    link,
    doi,
    arxiv: f.arxiv,
    pdf: f.pdf,
    code: f.code,
    slides: f.slides,
    website: f.website,
    abstract: f.abstract,
    tldr: f.tldr,
    topic: f.topic as Topic | undefined,
    selected: truthy(f.selected),
    corresponding: truthy(f.corresponding),
    preview,
    bibtex: toBibtex(e, SITE_ONLY),
    citations: citations.papers[e.key],
  };
}

/** All papers, newest first (same year: later in papers.bib comes first). */
export const papers: Paper[] = parseBib(bibSrc)
  .map(toPaper)
  .sort((a, b) => b.year - a.year || b.index - a.index);

export const selectedPapers = papers.filter((p) => p.selected);

export function papersByYear(list: Paper[]) {
  const groups = new Map<number, Paper[]>();
  for (const p of list) groups.set(p.year, [...(groups.get(p.year) ?? []), p]);
  return [...groups.entries()];
}

export const buildDate = new Date();
