// Traceability report: maps every requirement id in requirements/ to the
// tests whose titles carry it, and names each requirement no test covers.
// Run with `npm run trace`. Writes reports/traceability.md and prints it.
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export type Requirement = { id: string; text: string };
export type TestCase = { file: string; title: string; ids: string[] };
export type Level = 'browser' | 'unit';

// Requirements with no browser test on purpose, each planned in the README
// roadmap. A gap not on this list fails the run, and so does an entry here that
// a test now covers: closing a gap means removing it from the list in the same PR.
export const KNOWN_GAPS: string[] = [];

const REQ_DEFINITION = /^- \*\*(REQ-\d+\.\d+)\*\* (.+)$/gm;
// A title in single, double or back quotes, with escaped quotes inside.
const TEST_TITLE = /\b(?:test|it)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
const TITLE_ID = /\[(REQ-\d+\.\d+)\]/g;

export function parseRequirements(markdown: string): Requirement[] {
  return [...markdown.matchAll(REQ_DEFINITION)].map(([, id, text]) => ({
    id,
    text: firstSentence(text),
  }));
}

// A table test: `it.each([...])('title', ...)` or `test.each<T>([...])(...)`.
const TABLE_START = /\b(?:test|it)\.each(?:<[^>]*>)?\(\s*\[/g;
const TABLE_TITLE = /^\s*,?\s*\)\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/;
// A row's own id, for titles that start with `[$req]`: `{ req: 'REQ-2.2', ... }`.
const ROW_ID = /\breq:\s*['"`](REQ-\d+\.\d+)['"`]/;

const idsIn = (title: string) => [...title.matchAll(TITLE_ID)].map(([, id]) => id);

// Splits an array literal into its top-level rows. `start` is the index just
// after the opening `[`. Returns the rows and the index of the closing `]`.
function tableRows(source: string, start: number): { rows: string[]; end: number } {
  const rows: string[] = [];
  let depth = 0;
  let quote = '';
  let rowStart = start;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if ('[{('.includes(ch)) depth++;
    else if (depth > 0) {
      if (']})'.includes(ch)) depth--;
    } else if (ch === ',' || ch === ']') {
      const row = source.slice(rowStart, i).trim();
      if (row) rows.push(row);
      rowStart = i + 1;
      if (ch === ']') return { rows, end: i };
    }
  }
  return { rows, end: source.length };
}

// One test case per row, so a table counts as many tests as it has rows.
function parseTables(file: string, source: string): { at: number; test: TestCase }[] {
  return [...source.matchAll(TABLE_START)].flatMap((match) => {
    const { rows, end } = tableRows(source, match.index + match[0].length);
    const title = TABLE_TITLE.exec(source.slice(end + 1))?.[2];
    if (title === undefined) return [];
    return rows.map((row) => {
      const rowId = title.includes('[$req]') ? ROW_ID.exec(row)?.[1] : undefined;
      const ids = rowId ? [rowId, ...idsIn(title)] : idsIn(title);
      return { at: match.index, test: { file, title, ids } };
    });
  });
}

export function parseTests(file: string, source: string): TestCase[] {
  const plain = [...source.matchAll(TEST_TITLE)].map((match) => ({
    at: match.index,
    test: { file, title: match[2], ids: idsIn(match[2]) },
  }));
  return [...plain, ...parseTables(file, source)]
    .sort((a, b) => a.at - b.at)
    .map(({ test }) => test)
    .filter((test) => test.ids.length > 0);
}

function firstSentence(text: string): string {
  const end = text.search(/\.(\s|$)/);
  return end === -1 ? text : text.slice(0, end + 1);
}

function byId(a: string, b: string): number {
  const [a1, a2] = a.slice(4).split('.').map(Number);
  const [b1, b2] = b.slice(4).split('.').map(Number);
  return a1 - b1 || a2 - b2;
}

export function buildReport(
  requirements: Requirement[],
  tests: Record<Level, TestCase[]>,
  knownGaps: string[] = KNOWN_GAPS,
): {
  markdown: string;
  gaps: string[];
  newGaps: string[];
  closedKnownGaps: string[];
  unknownIds: string[];
} {
  const known = new Set(requirements.map((r) => r.id));
  const all = [...tests.browser, ...tests.unit];
  const unknownIds = [...new Set(all.flatMap((t) => t.ids).filter((id) => !known.has(id)))].sort(
    byId,
  );
  const count = (level: Level, id: string) => tests[level].filter((t) => t.ids.includes(id));

  const rows = [...requirements]
    .sort((a, b) => byId(a.id, b.id))
    .map((req) => {
      const browser = count('browser', req.id);
      const unit = count('unit', req.id);
      const status = browser.length > 0 ? 'covered' : unit.length > 0 ? 'unit only' : '**GAP**';
      const files = [...new Set(browser.map((t) => t.file.replace(/^tests\//, '')))].join(', ');
      return { req, browser, unit, status, files };
    });
  const gaps = rows.filter((r) => r.browser.length === 0).map((r) => r.req.id);
  const newGaps = gaps.filter((id) => !knownGaps.includes(id));
  const closedKnownGaps = knownGaps.filter((id) => !gaps.includes(id));
  const accepted = gaps.filter((id) => knownGaps.includes(id));

  const lines = [
    '# Traceability report',
    '',
    `${requirements.length} requirements, ${rows.length - gaps.length} covered by browser tests, ${gaps.length} not.`,
    'A requirement is covered when a test title carries its id, for example `[REQ-2.2]`.',
    '',
    '| Requirement | Browser tests | Unit tests | Status | Browser test files |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (r) =>
        `| **${r.req.id}** ${r.req.text} | ${r.browser.length} | ${r.unit.length} | ${r.status} | ${r.files || '-'} |`,
    ),
  ];
  if (accepted.length > 0) {
    lines.push(
      '',
      `**Known gaps (no browser test, planned in the README roadmap):** ${accepted.join(', ')}.`,
    );
  }
  if (newGaps.length > 0) {
    lines.push(
      '',
      `**New gaps:** ${newGaps.join(', ')}. Add a test, or add the id to KNOWN_GAPS in scripts/traceability.ts with a plan in the roadmap.`,
    );
  }
  if (closedKnownGaps.length > 0) {
    lines.push(
      '',
      `**Known gaps that are now covered:** ${closedKnownGaps.join(', ')}. Remove them from KNOWN_GAPS in scripts/traceability.ts.`,
    );
  }
  if (unknownIds.length > 0) {
    lines.push('', `**Unknown ids in test titles:** ${unknownIds.join(', ')}. Fix the title.`);
  }
  return { markdown: `${lines.join('\n')}\n`, gaps, newGaps, closedKnownGaps, unknownIds };
}

function filesIn(dir: string, suffix: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith(suffix))
    .map((name) => join(dir, name))
    .sort();
}

function readTests(dir: string, suffix: string): TestCase[] {
  return filesIn(dir, suffix).flatMap((file) =>
    parseTests(relative('.', file), readFileSync(file, 'utf8')),
  );
}

function main(): void {
  const requirements = filesIn('requirements', '.md').flatMap((file) =>
    parseRequirements(readFileSync(file, 'utf8')),
  );
  const report = buildReport(requirements, {
    browser: readTests('tests', '.spec.ts'),
    unit: readTests('app/src', '.test.ts'),
  });

  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/traceability.md', report.markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.markdown);
  }
  console.log(report.markdown);

  // Known gaps are accepted and named in the report. A new gap, a known gap
  // that is now covered, or a title with an id no requirement defines fails.
  const failed =
    report.newGaps.length + report.closedKnownGaps.length + report.unknownIds.length > 0;
  if (failed) process.exitCode = 1;
}

if (process.argv[1]?.endsWith('traceability.ts')) main();
