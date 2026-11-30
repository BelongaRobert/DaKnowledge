import { writeFile } from 'fs/promises';
import { join } from 'path';
import { DaKnowledge } from './engine.js';

const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
  'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings',
  '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Tobit', 'Judith',
  'Esther', '1 Maccabees', '2 Maccabees', 'Job', 'Psalm', 'Psalms',
  'Proverbs', 'Ecclesiastes', 'Song', 'Wisdom', 'Sirach',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Baruch', 'Ezekiel', 'Daniel',
  'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum',
  'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts',
  'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
  'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude',
  'Revelation'
];

function isBiblical(ref) {
  return BOOKS.some((book) => ref === book || ref.startsWith(`${book} `));
}

function siteLink(path) {
  // Emit markdown file links so MkDocs rewrites them for directory URLs.
  // citation-index(.es).md lives in website/docs/scripture/.
  const withoutPrefix = path.startsWith('site/') ? path.slice(5) : path;
  const normalized = withoutPrefix
    .replace(/\\/g, '/')
    .replace(/\.es\.md$/, '.md');
  const withMd = normalized.endsWith('.md') ? normalized : `${normalized}.md`;
  if (withMd === 'index.md') return '../index.md';
  if (withMd.startsWith('scripture/')) {
    const rest = withMd.slice('scripture/'.length);
    return rest === 'index.md' ? 'index.md' : rest;
  }
  return `../${withMd}`;
}

function displayTitle(doc) {
  if (doc.title && doc.title !== 'index') return doc.title;
  const parts = doc.path.replace(/\.es\.md$/, '').replace(/\.md$/, '').split('/');
  const last = parts[parts.length - 1];
  if (last === 'index') return parts[parts.length - 2] || 'Home';
  return last;
}

function collectByRef(dk, { spanish }) {
  const byRef = new Map();
  for (const [path, doc] of dk.documents) {
    if (!path.startsWith('site/')) continue;
    if (path.includes('citation-index.md') || path.includes('citation-index.es.md')) continue;
    const isEs = path.includes('.es.md');
    if (spanish ? !isEs : isEs) continue;
    for (const ref of doc.scripture || []) {
      if (!isBiblical(ref)) continue;
      if (!byRef.has(ref)) byRef.set(ref, []);
      byRef.get(ref).push({ path, title: displayTitle(doc) });
    }
  }
  return byRef;
}

function renderIndex(byRef, { spanish }) {
  const refs = [...byRef.keys()].sort((a, b) => a.localeCompare(b));
  const lines = spanish
    ? [
        '---',
        'title: Índice de citas bíblicas',
        'topic: scripture',
        'tags:',
        '  - sagrada-escritura',
        '  - indice-de-citas',
        '---',
        '',
        '# Índice de citas bíblicas',
        '',
        'Versículos citados en el sitio publicado. Esta página se genera desde el motor de conocimiento y está destinada a la consulta, no a una doctrina nueva.',
        '',
        `Se indexan **${refs.length}** referencias en las páginas publicadas.`,
        '',
        '| Referencia | Páginas |',
        '|-----------|-------|'
      ]
    : [
        '---',
        'title: Scripture Index',
        'topic: scripture',
        'tags:',
        '  - scripture',
        '  - citation-index',
        '---',
        '',
        '# Scripture Index',
        '',
        'Verses cited on the published site. This page is generated from the knowledge engine and is meant for retrieval, not for a new doctrine.',
        '',
        `Indexed **${refs.length}** references across published pages.`,
        '',
        '| Reference | Pages |',
        '|-----------|-------|'
      ];

  for (const ref of refs) {
    const pages = byRef.get(ref)
      .filter((page, index, all) => all.findIndex((item) => item.path === page.path) === index)
      .map((page) => `[${page.title}](${siteLink(page.path)})`)
      .join('; ');
    lines.push(`| ${ref} | ${pages} |`);
  }

  lines.push('');
  if (spanish) {
    lines.push('*Véase también: [Sagrada Escritura](index.md) | [Canon bíblico](canon.md) | [Interpretación](interpretation.md)*');
  } else {
    lines.push('*See also: [Scripture](index.md) | [Biblical Canon](canon.md) | [Interpretation](interpretation.md)*');
  }
  lines.push('');
  return { refs, lines };
}

async function buildIndexes(repoRoot = process.cwd()) {
  const dk = new DaKnowledge(join(repoRoot, 'config.yaml'));
  await dk.init();

  const enByRef = collectByRef(dk, { spanish: false });
  const esByRef = collectByRef(dk, { spanish: true });

  const en = renderIndex(enByRef, { spanish: false });
  const es = renderIndex(esByRef, { spanish: true });

  const enTarget = join(repoRoot, 'website', 'docs', 'scripture', 'citation-index.md');
  const esTarget = join(repoRoot, 'website', 'docs', 'scripture', 'citation-index.es.md');
  await writeFile(enTarget, en.lines.join('\n'));
  await writeFile(esTarget, es.lines.join('\n'));

  return {
    references: en.refs.length,
    referencesEs: es.refs.length,
    target: enTarget,
    targetEs: esTarget
  };
}

const invoked = process.argv[1] && process.argv[1].endsWith('build-indexes.js');
if (invoked) {
  const result = await buildIndexes();
  console.log(`Wrote ${result.references} EN scripture references to ${result.target}`);
  console.log(`Wrote ${result.referencesEs} ES scripture references to ${result.targetEs}`);
}

export { buildIndexes, isBiblical };
