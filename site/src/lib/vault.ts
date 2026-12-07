import fs from 'node:fs';
import path from 'node:path';
import { marked, Renderer } from 'marked';

export type CategoryKey =
  | 'philosophes'
  | 'oeuvres'
  | 'concepts'
  | 'periodes'
  | 'disciplines'
  | 'traditions'
  | 'contemporains';

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
  roots: string[];
}

export const CATEGORIES: CategoryMeta[] = [
  {
    key: 'philosophes',
    label: 'Penseurs & Philosophes',
    shortLabel: 'Penseurs',
    description: 'Biographies, thèses centrales, œuvres, influences et postérité de l’Antiquité au XXᵉ siècle.',
    accent: '#8c3b2b',
    roots: ['C_Philosophes'],
  },
  {
    key: 'oeuvres',
    label: 'Œuvres fondatrices',
    shortLabel: 'Œuvres',
    description: 'Analyses détaillées de textes majeurs avec structure, concepts et citations collationnées.',
    accent: '#2c5282',
    roots: ['D_Oeuvres'],
  },
  {
    key: 'concepts',
    label: 'Concepts clés',
    shortLabel: 'Concepts',
    description: 'Notions fondamentales de la philosophie, leurs définitions, débats et lignées historiques.',
    accent: '#2f6f4e',
    roots: ['E_Concepts'],
  },
  {
    key: 'periodes',
    label: 'Périodes & Courants',
    shortLabel: 'Périodes',
    description: 'Synthèses historiques et écoles de pensée, de la Grèce antique à la pensée contemporaine.',
    accent: '#744210',
    roots: [
      '01_Antiquite',
      '02_Moyen_Age',
      '03_Renaissance',
      '04_Modernite',
      '05_XIXe_Siecle',
      '06_Xxe_Siecle',
      '07_Contemporain',
    ],
  },
  {
    key: 'disciplines',
    label: 'Disciplines',
    shortLabel: 'Disciplines',
    description: 'Les grandes branches de la philosophie : éthique, métaphysique, épistémologie, logique, esthétique…',
    accent: '#553c9a',
    roots: ['B_Disciplines'],
  },
  {
    key: 'traditions',
    label: 'Traditions du monde',
    shortLabel: 'Traditions',
    description: 'Philosophies indienne, chinoise, islamique, hébraïque, japonaise, africaine et précolombienne.',
    accent: '#975a16',
    roots: ['A_Grege_Traditions'],
  },
  {
    key: 'contemporains',
    label: 'Auteurs contemporains',
    shortLabel: 'Contemporains',
    description: 'Penseurs et théoriciens contemporains prolongeant les grands débats philosophiques.',
    accent: '#285e61',
    roots: ['F_Auteurs_Contemporains'],
  },
];

export const CATEGORY_BY_KEY: Record<CategoryKey, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c])
) as Record<CategoryKey, CategoryMeta>;

const ROOT_TO_CATEGORY: Record<string, CategoryKey> = {};
for (const cat of CATEGORIES) {
  for (const r of cat.roots) {
    ROOT_TO_CATEGORY[r] = cat.key;
  }
}

export const GITHUB_REPO_URL = 'https://github.com/auxtempspossibles/philo.page';

export interface TocItem {
  depth: number;
  text: string;
  id: string;
}

export interface InfoboxItem {
  label: string;
  value: string;
}

export interface VaultEntry {
  slug: string;
  publicSlug: string;
  url: string;
  relPath: string;
  rootFolder: string;
  category: CategoryKey;
  title: string;
  chapeau: string;
  excerpt: string;
  rawMarkdown: string;
  html: string;
  toc: TocItem[];
  infobox: InfoboxItem[];
  lineCount: number;
  wordCount: number;
  outgoingSlugs: string[];
  backlinkSlugs: string[];
  verificationStatus: 'collated' | 'verified' | 'standard';
  verificationLabel: string;
  githubUrl: string;
}

export interface VaultData {
  entries: VaultEntry[];
  bySlug: Map<string, VaultEntry>;
  byCategory: Record<CategoryKey, VaultEntry[]>;
  stats: {
    totalEntries: number;
    totalLinks: number;
    philosophersCount: number;
    worksCount: number;
    conceptsCount: number;
    collatedCount: number;
  };
}

function resolveVaultRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), '..'),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'C_Philosophes'))) {
      return dir;
    }
  }
  throw new Error(`Impossible de localiser la racine du coffre Philo depuis ${process.cwd()}`);
}

export function slugifyHeading(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function slugifySegment(seg: string): string {
  return seg
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Convert an internal Obsidian vault path (e.g. "C_Philosophes/Platon.md",
 * "D_Oeuvres/Giordano_Bruno/Giordano_Bruno.md", "01_Antiquite/periode.md")
 * into a clean, human-readable public URL slug without letter/number prefixes
 * or duplicated folder/file segments.
 */
export function computePublicSlug(relPath: string): string {
  const noExt = relPath.replace(/\.md$/i, '');
  const parts = noExt.split('/');
  const root = parts[0] || '';
  let rest = parts.slice(1);

  // Deduplicate trailing Folder/Folder pattern (e.g. E_Concepts/Etre/Etre -> Etre)
  if (rest.length >= 2 && rest[rest.length - 1].toLowerCase() === rest[rest.length - 2].toLowerCase()) {
    rest = rest.slice(0, -1);
  }
  // Drop trailing "periode" filename (e.g. 01_Antiquite/periode -> periodes/antiquite)
  if (rest.length >= 1 && rest[rest.length - 1].toLowerCase() === 'periode') {
    rest = rest.slice(0, -1);
  }

  let prefix: string[];
  if (root === 'C_Philosophes') {
    prefix = ['penseurs'];
  } else if (root === 'F_Auteurs_Contemporains') {
    prefix = ['contemporains'];
  } else if (root === 'D_Oeuvres') {
    prefix = ['oeuvres'];
  } else if (root === 'E_Concepts') {
    prefix = ['concepts'];
  } else if (root === 'B_Disciplines') {
    prefix = ['disciplines'];
  } else if (root === 'A_Grege_Traditions') {
    prefix = ['traditions'];
  } else if (/^\d+_/.test(root)) {
    prefix = ['periodes', root.replace(/^\d+_/, '')];
  } else {
    prefix = [root];
  }

  return [...prefix, ...rest].map(slugifySegment).filter(Boolean).join('/');
}

function capitalizeFirst(str: string): string {
  const s = str.trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Detect whether a Markdown link's visible label is a raw vault path
 * (e.g. "C_Philosophes/", "../C_Philosophes/Thales.md", "../../02_Moyen_Age/periode").
 */
function isRawVaultPathLabel(label: string): boolean {
  const clean = label.replace(/<[^>]+>/g, '').replace(/`/g, '').trim();
  if (!clean) return false;
  if (/^\.\.\//.test(clean)) return true;
  if (/\.md$/i.test(clean)) return true;
  if (/^(?:0[1-7]_|[A-F]_)[A-Za-z_]+(?:\/.*)?$/.test(clean)) return true;
  if (/^[A-Za-z0-9_]+\/$/.test(clean)) return true;
  if (clean === 'periode' || clean === 'periode.md') return true;
  return false;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

const GENERIC_NOTE_DESCRIPTIONS = [
  /^synthèse\s+d['’]un\s+texte\s+fondateur\s*:/i,
  /^synthèse\s+top-level\s+pour\s+/i,
  /^contexte\s+historique\s+et\s+point\s+d['’]entrée/i,
  /^synthèse\s+(du\s+mouvement|de\s+l['’]école),?\s+pour\s+lecture/i,
  /^définition\s+rigoureuse,\s+généalogie/i,
];

function cleanHeaderCallout(rawBlockquote: string): { isInternal: boolean; chapeau: string } {
  // Flatten multiline blockquote into lines without leading "> "
  const lines = rawBlockquote
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*>\s?/, '').trim())
    .filter(Boolean);
  const joined = lines.join(' ');

  const isHeaderMeta =
    /^\*\*(?:Note|Fiche)\s+(?:de\s+|d['’])?(?:concept|œuvre|oeuvre|discipline|période|courant|tradition)\*\*/i.test(
      joined
    ) ||
    /pas\s+de\s+duplication|vivent\s+dans|vit\s+dans|Convention\s+du\s+projet|Convention\s*:\s*tout\s+penseur|Fiche\s+de\s+période\s+parente|hors\s+périmètre\s+de\s+cette\s+note|existent\s+désormais\s+dans\s+`?D_Oeuvres|n['’]ont\s+pas\s+encore\s+de\s+fiche\s+dans/i.test(
      joined
    );

  if (!isHeaderMeta) {
    return { isInternal: false, chapeau: '' };
  }

  // Pure maintainer note with no encyclopedic intro
  if (
    /^\*\*Note\*\*\s*:|hors\s+périmètre|existent\s+désormais\s+dans|Convention\s*:\s*tout\s+penseur/i.test(
      joined
    )
  ) {
    return { isInternal: true, chapeau: '' };
  }

  // Strip the mechanical "**Note de concept** — " prefix
  let text = joined.replace(
    /^\*\*(?:Note|Fiche)\s+(?:de\s+|d['’])?(?:concept|œuvre|oeuvre|discipline|période|courant|tradition)\*\*\s*(?:—|--|:|-)?\s*/i,
    ''
  );

  // Remove internal vault-organization sentences
  text = text
    .replace(/\s*(?:Les\s+fiches|La\s+fiche)[^.!?\n]*?(?:vivent|vit)\s+dans[\s\S]*$/i, '')
    .replace(/\s*Fiche\s+de\s+période\s+parente\s*:[\s\S]*$/i, '')
    .replace(/\s*Chaque\s+sous-période\s+a\s+sa\s+propre\s+fiche[\s\S]*$/i, '')
    .replace(/\s*Convention\s+du\s+projet\s*:[\s\S]*$/i, '')
    .replace(/\s*:?\s*pas\s+de\s+duplication[\s\S]*$/i, '')
    .trim();

  if (!text || text.length < 12) {
    return { isInternal: true, chapeau: '' };
  }
  if (GENERIC_NOTE_DESCRIPTIONS.some((re) => re.test(text))) {
    return { isInternal: true, chapeau: '' };
  }

  return { isInternal: true, chapeau: capitalizeFirst(text) };
}

/**
 * Strip internal Obsidian vault notes, checklists, and housekeeping remarks
 * from the Markdown body before rendering public HTML on philo.page.
 * (Never mutates the source Markdown files or the link graph.)
 */
function sanitizeBodyForWeb(bodyWithoutH1: string): { chapeau: string; body: string } {
  const lines = bodyWithoutH1.split(/\r?\n/);
  const out: string[] = [];
  let chapeau = '';
  let skipSection = false;
  let seenContentHeading = false;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Detect H2 sections
    if (/^##\s+/.test(trimmed)) {
      if (/^##\s+À\s+compléter\b/i.test(trimmed)) {
        skipSection = true;
        i++;
        continue;
      }
      skipSection = false;
      seenContentHeading = true;
      // Clean parenthetical vault folder hints inside headings
      const cleanHeading = line.replace(/\s*\(fiches?\s+dans\s+`?C_Philosophes\/?`?[^)]*\)/gi, '');
      out.push(cleanHeading);
      i++;
      continue;
    }

    if (skipSection) {
      i++;
      continue;
    }

    // Group contiguous blockquote lines
    if (trimmed.startsWith('>')) {
      const bqLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        bqLines.push(lines[i]);
        i++;
      }
      const bqRaw = bqLines.join('\n');
      const { isInternal, chapeau: extracted } = cleanHeaderCallout(bqRaw);
      if (isInternal) {
        if (!seenContentHeading && !chapeau && extracted) {
          chapeau = extracted;
        }
        continue;
      }
      out.push(...bqLines);
      continue;
    }

    // Drop standalone repo housekeeping bullets/lines
    if (
      /^\s*[-*]\s+\*\*À\s+relier\b/i.test(line) ||
      /^\s*À\s+relier\s+(?:à|,)/i.test(line) ||
      /^\s*[-*]\s+\*\*À\s+venir\s+en\s+concepts\*\*/i.test(line) ||
      /^\s*[-*]\s+Piste\s+de\s+travail\s*:\s*créer\s+une\s+fiche/i.test(line) ||
      /^\s*\*Mise\s+à\s+jour\s*:.*fiche\s+déplacée\s+depuis/i.test(line)
    ) {
      i++;
      continue;
    }

    // Clean inline parenthetical internal vault hints without removing philosophy content
    const cleanedLine = line
      .replace(/\s*\(cf\.\s*checklist\s+`?(?:0[1-7]_|[A-F]_)[A-Za-z_]+`?[^)]*\)/gi, '')
      .replace(/\s*\(cf\.\s*les\s+fiches\s+de\s+`?C_Philosophes\/?`?\)/gi, '')
      .replace(/\s*;\s*fiche\s+absente\s+du\s+dossier\s+`?C_Philosophes\/?`?/gi, '')
      .replace(/\s*\(Vérifié\s+sur\s+disque\s*:[^)]*\)/gi, '')
      .replace(/\s*—\s*pas\s+encore\s+de\s+fiche(?:s)?\s+dans\s+`?C_Philosophes\/?`?\.?/gi, '.')
      .replace(/\s*:\s*pas\s+encore\s+de\s+fiche(?:s)?\s+dans\s+`?C_Philosophes\/?`?\.?/gi, '.');

    out.push(cleanedLine);
    i++;
  }

  return { chapeau, body: out.join('\n') };
}

function stripMarkdown(md: string): string {
  return md
    .replace(/\[\[([^\]|]+?)(?:\\?\|([^\]]+?))?\]\]/g, (_, target, label) => label || target.split('/').pop() || target)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(raw: string, relPath: string): string {
  const match = raw.match(/^#\s+(.+)$/m);
  if (match) {
    return stripMarkdown(match[1]);
  }
  const base = path.basename(relPath, '.md');
  return base.replace(/_/g, ' ');
}

function extractExcerpt(raw: string): string {
  const lines = raw.split(/\r?\n/);
  const paragraphs: string[] = [];
  let buffer: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (buffer.length > 0) {
        paragraphs.push(buffer.join(' '));
        buffer = [];
      }
      continue;
    }
    if (
      trimmed.startsWith('#') ||
      trimmed.startsWith('|') ||
      trimmed.startsWith('---') ||
      trimmed.startsWith('```')
    ) {
      if (buffer.length > 0) {
        paragraphs.push(buffer.join(' '));
        buffer = [];
      }
      continue;
    }
    if (trimmed.startsWith('>')) {
      const cleaned = trimmed.replace(/^>+\s*/, '');
      if (!cleaned.startsWith('**Note') && !cleaned.startsWith('La fiche')) {
        buffer.push(cleaned);
      }
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || /^\d+\.\s/.test(trimmed)) {
      if (paragraphs.length === 0 && buffer.length === 0) {
        const cleaned = trimmed.replace(/^([-*]|\d+\.)\s+/, '');
        buffer.push(cleaned);
      }
      continue;
    }
    buffer.push(trimmed);
  }
  if (buffer.length > 0) {
    paragraphs.push(buffer.join(' '));
  }

  const best = paragraphs
    .map((p) => stripMarkdown(p))
    .find((p) => p.length > 40);

  if (!best) return '';
  return best.length > 200 ? best.slice(0, 197).replace(/\s+\S*$/, '') + '…' : best;
}

function extractInfobox(raw: string): InfoboxItem[] {
  const items: InfoboxItem[] = [];
  const seen = new Set<string>();
  const lines = raw.split(/\r?\n/).slice(0, 80);
  const allowedLabels = [
    'naissance',
    'décès',
    'mort',
    'époque',
    'période',
    'courant',
    'école',
    'auteur',
    'auteurs',
    'date',
    'publication',
    'édition',
    'langue',
    'tradition',
    'domaine',
    'contexte historique',
    'thèse centrale',
  ];

  for (const line of lines) {
    const m = line.match(/^\s*[-*]\s+\*\*([^:*]+?)\s*:?\*\*\s*:?\s*(.+)$/);
    if (!m) continue;
    const label = m[1].trim();
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    if (!allowedLabels.some((a) => key.startsWith(a))) continue;
    const value = stripMarkdown(m[2]);
    if (!value) continue;
    seen.add(key);
    items.push({
      label,
      value: value.length > 140 ? value.slice(0, 137).replace(/\s+\S*$/, '') + '…' : value,
    });
    if (items.length >= 6) break;
  }
  return items;
}

function detectVerification(raw: string): { status: 'collated' | 'verified' | 'standard'; label: string } {
  if (/collationn[ée]e?s?\s+sur\s+l['’]imprim[ée]|collationn[ée]e?s?\s*\(/i.test(raw)) {
    return { status: 'collated', label: 'Citations collationnées sur imprimé' };
  }
  if (/Fact-check|Stephanus|Bekker|Gallica|Internet Archive|Wikisource/i.test(raw)) {
    return { status: 'verified', label: 'Références primaires sourcées' };
  }
  return { status: 'standard', label: 'Fiche encyclopédique' };
}

function walkMarkdownFiles(vaultRoot: string): string[] {
  const results: string[] = [];
  const roots = Object.keys(ROOT_TO_CATEGORY);

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== '_TEMPLATE.md') {
        results.push(full);
      }
    }
  }

  for (const r of roots) {
    const abs = path.join(vaultRoot, r);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
      walk(abs);
    }
  }

  return results.sort();
}

let cachedVault: VaultData | null = null;

export function getVault(): VaultData {
  if (cachedVault) return cachedVault;

  const vaultRoot = resolveVaultRoot();
  const absFiles = walkMarkdownFiles(vaultRoot);

  // Pass 1: register all slugs, public URLs, titles & case-insensitive lookup
  const slugSet = new Set<string>();
  const lowerToSlug = new Map<string, string>();
  const slugToPublicUrl = new Map<string, string>();
  const slugToTitle = new Map<string, string>();
  const rawRecords: Array<{
    absPath: string;
    relPath: string;
    slug: string;
    publicSlug: string;
    rootFolder: string;
    category: CategoryKey;
    title: string;
    rawMarkdown: string;
  }> = [];

  for (const absPath of absFiles) {
    const relPath = path.relative(vaultRoot, absPath).split(path.sep).join('/');
    const slug = relPath.replace(/\.md$/, '');
    const publicSlug = computePublicSlug(relPath);
    const rootFolder = relPath.split('/')[0];
    const category = ROOT_TO_CATEGORY[rootFolder];
    if (!category) continue;

    const rawMarkdown = fs.readFileSync(absPath, 'utf-8');
    const title = extractTitle(rawMarkdown, relPath);

    slugSet.add(slug);
    lowerToSlug.set(slug.toLowerCase(), slug);
    slugToPublicUrl.set(slug, `/${publicSlug}/`);
    slugToTitle.set(slug, title);

    rawRecords.push({
      absPath,
      relPath,
      slug,
      publicSlug,
      rootFolder,
      category,
      title,
      rawMarkdown,
    });
  }

  function resolveTargetSlug(rawTarget: string, fromRelPath: string): { slug?: string; externalUrl?: string; categoryKey?: CategoryKey } {
    const cleaned = rawTarget.trim().replace(/\\$/, '').trim();
    if (!cleaned) return {};
    if (/^https?:\/\//i.test(cleaned)) {
      return { externalUrl: cleaned };
    }

    const [pathPart] = cleaned.split('#');
    const withoutMd = pathPart.replace(/\.md$/i, '').replace(/\/+$/, '');
    if (!withoutMd) return {};

    // Direct root category folder link (e.g., E_Concepts or ../../E_Concepts/)
    const fromDir = path.dirname(fromRelPath);
    const candidates: string[] = [];

    if (!withoutMd.startsWith('.')) {
      candidates.push(withoutMd.replace(/^\/+/, ''));
    }
    const relResolved = path.posix.normalize(path.posix.join(fromDir, withoutMd)).replace(/^\/+/, '');
    candidates.push(relResolved);

    for (const cand of candidates) {
      if (slugSet.has(cand)) return { slug: cand };
      const ci = lowerToSlug.get(cand.toLowerCase());
      if (ci) return { slug: ci };
      const nested = `${cand}/${path.posix.basename(cand)}`;
      if (slugSet.has(nested)) return { slug: nested };
      const nestedCi = lowerToSlug.get(nested.toLowerCase());
      if (nestedCi) return { slug: nestedCi };
      const periodIndex = `${cand}/periode`;
      if (slugSet.has(periodIndex)) return { slug: periodIndex };
      const periodIndexCi = lowerToSlug.get(periodIndex.toLowerCase());
      if (periodIndexCi) return { slug: periodIndexCi };
      if (ROOT_TO_CATEGORY[cand]) return { categoryKey: ROOT_TO_CATEGORY[cand] };
    }

    // Fallback: GitHub file link if it exists in repo root (e.g., VERIFICATION.md, INDEX.md)
    const fallbackPath = relResolved.endsWith('.md') ? relResolved : `${relResolved}.md`;
    if (fs.existsSync(path.join(vaultRoot, fallbackPath))) {
      return { externalUrl: `${GITHUB_REPO_URL}/blob/main/${fallbackPath}` };
    }

    return {};
  }

  // Pass 2: render Markdown, resolve links, record graph edges
  const entries: VaultEntry[] = [];
  const bySlug = new Map<string, VaultEntry>();
  const backlinksMap = new Map<string, Set<string>>();
  let totalLinks = 0;

  for (const rec of rawRecords) {
    const outgoingSet = new Set<string>();
    const toc: TocItem[] = [];
    const seenHeadingIds = new Map<string, number>();

    // Strip the first H1 from body since the page layout renders the title prominently
    const bodyWithoutH1 = rec.rawMarkdown.replace(/^#\s+.+\r?\n?/, '');

    // Preserve all graph edges from the raw Markdown (including any links in stripped sections)
    for (const m of bodyWithoutH1.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const inner = m[1];
      const pipeIdx = inner.search(/\\?\|/);
      const targetRaw = (pipeIdx !== -1 ? inner.slice(0, pipeIdx).replace(/\\$/, '') : inner).trim();
      const resolved = resolveTargetSlug(targetRaw, rec.relPath);
      if (resolved.slug) outgoingSet.add(resolved.slug);
    }
    for (const m of bodyWithoutH1.matchAll(/(?<!\[)\[[^\]]+\]\(([^)]+)\)/g)) {
      const href = m[1].trim();
      if (href && !/^(?:https?:|mailto:|#|\/)/i.test(href)) {
        const resolved = resolveTargetSlug(href, rec.relPath);
        if (resolved.slug) outgoingSet.add(resolved.slug);
      }
    }

    // Sanitize internal Obsidian notes, checklists & raw vault hints for public web rendering
    const { chapeau: rawChapeau, body: webBody } = sanitizeBodyForWeb(bodyWithoutH1);

    function rewriteWikilinks(text: string): string {
      return text.replace(/\[\[([^\]]+)\]\]/g, (_full, inner: string) => {
        // Split on unescaped or escaped pipe
        const pipeIdx = inner.search(/\\?\|/);
        let targetRaw = inner;
        let label = '';
        if (pipeIdx !== -1) {
          targetRaw = inner.slice(0, pipeIdx).replace(/\\$/, '').trim();
          label = inner.slice(pipeIdx).replace(/^\\?\|/, '').trim();
        } else {
          targetRaw = inner.trim();
        }

        const anchorMatch = targetRaw.match(/#(.+)$/);
        const anchor = anchorMatch ? `#${slugifyHeading(anchorMatch[1])}` : '';
        const resolved = resolveTargetSlug(targetRaw, rec.relPath);

        const fallbackLabel =
          (resolved.slug ? slugToTitle.get(resolved.slug) : undefined) ||
          (resolved.categoryKey ? CATEGORY_BY_KEY[resolved.categoryKey].shortLabel : undefined) ||
          targetRaw
            .split('#')[0]
            .split('/')
            .pop()
            ?.replace(/\.md$/i, '')
            .replace(/_/g, ' ') ||
          targetRaw;

        const displayLabel = label && !isRawVaultPathLabel(label) ? label : fallbackLabel;

        if (resolved.slug) {
          outgoingSet.add(resolved.slug);
          const cleanUrl = slugToPublicUrl.get(resolved.slug) || `/${resolved.slug}/`;
          return `[${displayLabel}](${cleanUrl}${anchor})`;
        }
        if (resolved.categoryKey) {
          return `[${displayLabel}](/categorie/${resolved.categoryKey}/)`;
        }
        if (resolved.externalUrl) {
          return `[${displayLabel}](${resolved.externalUrl})`;
        }
        return displayLabel;
      });
    }

    // Rewrite [[wikilinks]] to standard Markdown links before passing to marked
    const preprocessed = rewriteWikilinks(webBody);
    const chapeauHtml = rawChapeau
      ? (marked.parseInline(rewriteWikilinks(rawChapeau), { gfm: true }) as string)
      : '';

    const renderer = new Renderer();
    const defaultLink = renderer.link.bind(renderer);

    renderer.heading = function ({ tokens, depth }) {
      const htmlText = this.parser.parseInline(tokens);
      const plainText = decodeHtmlEntities(htmlText.replace(/<[^>]+>/g, '')).trim();
      let baseId = slugifyHeading(plainText) || `section-${toc.length + 1}`;
      const count = seenHeadingIds.get(baseId) || 0;
      seenHeadingIds.set(baseId, count + 1);
      const id = count > 0 ? `${baseId}-${count + 1}` : baseId;

      if (depth === 2 || depth === 3) {
        toc.push({ depth, text: plainText, id });
      }
      return `<h${depth} id="${id}"><a class="heading-anchor" href="#${id}" aria-hidden="true">#</a>${htmlText}</h${depth}>\n`;
    };

    renderer.link = function (token) {
      let href = token.href || '';
      let overrideLabel: string | null = null;
      if (href && !href.startsWith('http://') && !href.startsWith('https://') && !href.startsWith('mailto:') && !href.startsWith('#') && !href.startsWith('/')) {
        const anchorMatch = href.match(/#(.+)$/);
        const anchor = anchorMatch ? `#${slugifyHeading(anchorMatch[1])}` : '';
        const resolved = resolveTargetSlug(href, rec.relPath);
        if (resolved.slug) {
          outgoingSet.add(resolved.slug);
          href = `${slugToPublicUrl.get(resolved.slug) || `/${resolved.slug}/`}${anchor}`;
          if (isRawVaultPathLabel(token.text || '')) {
            overrideLabel = slugToTitle.get(resolved.slug) || null;
          }
        } else if (resolved.categoryKey) {
          href = `/categorie/${resolved.categoryKey}/`;
          if (isRawVaultPathLabel(token.text || '')) {
            overrideLabel = CATEGORY_BY_KEY[resolved.categoryKey].shortLabel;
          }
        } else if (resolved.externalUrl) {
          href = resolved.externalUrl;
        }
      }
      const isExternal = /^https?:\/\//i.test(href);
      let rendered: string;
      if (overrideLabel) {
        const safeHref = href.replace(/"/g, '&quot;');
        const safeLabel = overrideLabel.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        rendered = `<a href="${safeHref}">${safeLabel}</a>`;
      } else {
        rendered = defaultLink({ ...token, href });
      }
      if (isExternal) {
        return rendered.replace('<a ', '<a target="_blank" rel="noopener noreferrer" ');
      }
      return rendered;
    };

    const html = marked.parse(preprocessed, {
      gfm: true,
      breaks: false,
      renderer,
    }) as string;

    const title = rec.title;
    const chapeauPlain = rawChapeau ? stripMarkdown(rawChapeau) : '';
    const excerpt =
      chapeauPlain.length > 30
        ? chapeauPlain.length > 200
          ? chapeauPlain.slice(0, 197).replace(/\s+\S*$/, '') + '…'
          : chapeauPlain
        : extractExcerpt(webBody);
    const infobox = extractInfobox(rec.rawMarkdown);
    const verification = detectVerification(rec.rawMarkdown);
    const lineCount = rec.rawMarkdown.split(/\r?\n/).length;
    const wordCount = stripMarkdown(rec.rawMarkdown).split(/\s+/).filter(Boolean).length;
    totalLinks += outgoingSet.size;

    const entry: VaultEntry = {
      slug: rec.slug,
      publicSlug: rec.publicSlug,
      url: `/${rec.publicSlug}/`,
      relPath: rec.relPath,
      rootFolder: rec.rootFolder,
      category: rec.category,
      title,
      chapeau: chapeauHtml,
      excerpt,
      rawMarkdown: rec.rawMarkdown,
      html,
      toc,
      infobox,
      lineCount,
      wordCount,
      outgoingSlugs: Array.from(outgoingSet),
      backlinkSlugs: [],
      verificationStatus: verification.status,
      verificationLabel: verification.label,
      githubUrl: `${GITHUB_REPO_URL}/blob/main/${rec.relPath}`,
    };

    entries.push(entry);
    bySlug.set(entry.slug, entry);

    for (const targetSlug of outgoingSet) {
      if (targetSlug === entry.slug) continue;
      if (!backlinksMap.has(targetSlug)) {
        backlinksMap.set(targetSlug, new Set());
      }
      backlinksMap.get(targetSlug)!.add(entry.slug);
    }
  }

  // Pass 3: attach backlinks and group by category
  const byCategory: Record<CategoryKey, VaultEntry[]> = {
    philosophes: [],
    oeuvres: [],
    concepts: [],
    periodes: [],
    disciplines: [],
    traditions: [],
    contemporains: [],
  };

  let collatedCount = 0;
  for (const entry of entries) {
    entry.backlinkSlugs = Array.from(backlinksMap.get(entry.slug) || []).sort((a, b) => {
      const ea = bySlug.get(a)?.title || a;
      const eb = bySlug.get(b)?.title || b;
      return ea.localeCompare(eb, 'fr');
    });
    byCategory[entry.category].push(entry);
    if (entry.verificationStatus === 'collated') collatedCount++;
  }

  for (const key of Object.keys(byCategory) as CategoryKey[]) {
    byCategory[key].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  }

  cachedVault = {
    entries,
    bySlug,
    byCategory,
    stats: {
      totalEntries: entries.length,
      totalLinks,
      philosophersCount: byCategory.philosophes.length + byCategory.contemporains.length,
      worksCount: byCategory.oeuvres.length,
      conceptsCount: byCategory.concepts.length,
      collatedCount,
    },
  };

  return cachedVault;
}
