// Builds submission/Namma-Neeru-Documentation.docx and submission/FORM-ANSWERS.md
// from team.json, the saved test results and the screenshots. Run: npm run docs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, HeadingLevel, ImageRun, LevelFormat, Packer,
  PageNumber, Paragraph, ShadingType, Table, TableCell, TableOfContents, TableRow, TextRun, WidthType,
} from 'docx';
import { launchBrowser } from '../e2e/harness.js';
import { DIAGRAMS } from './diagrams.js';
import * as C from './content.js';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
// Names and USNs go in team.private.json, which git ignores. Its values replace those in team.json.
const team = { ...json('./team.json'), ...(fs.existsSync(at('./team.private.json')) && json('./team.private.json')) };
fs.mkdirSync(at('../submission'), { recursive: true });
fs.mkdirSync(at('./diagrams'), { recursive: true });

const browser = await launchBrowser();
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const [name, [svg, width, height]] of Object.entries(DIAGRAMS)) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<body style="margin:0">${svg}`);
  await page.screenshot({ path: at(`./diagrams/${name}.png`) });
}
await browser.close();

// ---------- building blocks ----------
const FONT = 'Calibri', TEAL = '0B4A56', WIDTH = 9026; // A4 with 1 inch margins

/** Turns **bold**, [text](url) and FILL IN markers into runs. */
function runs(text, base = {}) {
  return String(text).split(/(\*\*.+?\*\*|\[.+?\]\(.+?\)|FILL IN(?:: S001, S002 or S003)?)/).filter(Boolean).map((part) => {
    const link = part.match(/^\[(.+?)\]\((.+?)\)$/);
    if (link) return new ExternalHyperlink({ link: link[2], children: [new TextRun({ ...base, text: link[1], style: 'Hyperlink' })] });
    if (part.startsWith('**')) return new TextRun({ ...base, text: part.slice(2, -2), bold: true });
    if (part.startsWith('FILL IN')) return new TextRun({ ...base, text: part, highlight: 'yellow' });
    return new TextRun({ ...base, text: part });
  });
}
const p = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 140 }, ...opts });
const h1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1, pageBreakBefore: true });
const h2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
const bullets = (items) => items.map((t) => p(t, { numbering: { reference: 'bullets', level: 0 }, spacing: { after: 70 } }));
let listNo = 0;
const numbered = (items) => {
  const instance = ++listNo;
  return items.map((t) => p(t, { numbering: { reference: 'numbers', level: 0, instance }, spacing: { after: 70 } }));
};
const border = { style: BorderStyle.SINGLE, size: 4, color: 'B9C9C6' };
function table(head, rows, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.floor((w / total) * WIDTH));
  widths[0] += WIDTH - widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, header) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    borders: { top: border, bottom: border, left: border, right: border },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: header ? { type: ShadingType.CLEAR, fill: TEAL } : undefined,
    children: [new Paragraph({ children: runs(text, { size: 20, ...(header && { bold: true, color: 'FFFFFF' }) }) })],
  });
  return [
    new Table({
      width: { size: WIDTH, type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({ tableHeader: true, cantSplit: true, children: head.map((t, i) => cell(t, i, true)) }),
        ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t ?? '', i)) })),
      ],
    }),
    new Paragraph({ spacing: { after: 120 } }),
  ];
}
function image(path, caption, width = 600) {
  const data = fs.readFileSync(at(path));
  const [w, h] = [data.readUInt32BE(16), data.readUInt32BE(20)]; // PNG header
  const scale = Math.min(width / w, 620 / h);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120 },
      children: [new ImageRun({ type: 'png', data, transformation: { width: Math.round(w * scale), height: Math.round(h * scale) }, altText: { name: caption, title: caption, description: caption } })],
    }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 220 }, children: [new TextRun({ text: caption, italics: true, size: 19, color: '47605F' })] }),
  ];
}

// ---------- test results ----------
// Vitest records absolute paths; keep only the part inside the project, so no username is committed.
const apiFile = at('./test-results/api.json');
const root = at('..').replaceAll('\\', '/');
fs.writeFileSync(apiFile, fs.readFileSync(apiFile, 'utf8').replaceAll(root, ''));
const api = json('./test-results/api.json');
const e2e = json('./test-results/e2e.json');
const split = (title) => title.match(/^([A-Z]\d+) (.+)$/).slice(1);
const order = (a, b) => 'PABRC'.indexOf(a[0][0]) - 'PABRC'.indexOf(b[0][0]) || a[0].slice(1) - b[0].slice(1);
const apiRows = api.testResults.flatMap((f) => f.assertionResults)
  .map((t) => [...split(t.title), t.status === 'passed' ? 'Pass' : 'FAIL']).sort(order);
const e2eRows = e2e.results.map((t) => [...split(t.name), t.ok ? 'Pass' : 'FAIL']);
const passed = [...apiRows, ...e2eRows].filter((r) => r[2] === 'Pass').length;
const total = apiRows.length + e2eRows.length;
const ranOn = new Date(e2e.ranAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

// ---------- document ----------
const children = [
  new Paragraph({ spacing: { before: 2200, after: 60 }, children: [new TextRun({ text: 'Namma Neeru', bold: true, size: 76, color: TEAL })] }),
  new Paragraph({ spacing: { after: 400 }, children: [new TextRun({ text: 'Fair-price water tanker booking and price-cap enforcement for Bengaluru', size: 30 })] }),
  p('Backend Development, CIA 3: project documentation'),
  p(`Section: ${team.section}`),
  ...table(['Name', 'USN', 'GitHub'], team.members.map((m) => [m.name, m.usn, m.github]), [4, 3, 4]),
  ...table(['Link', 'Address'], [
    ['Live application', team.deployedLink],
    ['Source code', team.repositoryLink],
    ['Demo password (all demo accounts)', team.demoPassword],
  ], [3, 7]),
  new Paragraph({ pageBreakBefore: true, spacing: { after: 160 }, children: [new TextRun({ text: 'Contents', bold: true, size: 34, color: TEAL })] }),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),

  h1('1. The problem'),
  ...C.problem.map((t) => p(t)),
  h2('What exists today, and the gap'),
  ...table(['Option', 'What it does', 'What it leaves open'], C.gap, [2, 4, 4]),
  h2('Our solution'),
  p(C.solution), ...bullets(C.solutionPoints),
  h2('Sources'), ...bullets(C.sources),

  h1('2. Requirements'),
  h2('Users and what they can do'),
  ...table(['Role', 'Can do', 'Cannot do'], C.roles, [2, 5, 4]),
  h2('Functional requirements'),
  ...table(['ID', 'Requirement', 'Checked by'], C.requirements, [1, 8, 2]),
  h2('Non-functional requirements'), ...bullets(C.nonFunctional),

  h1('3. Design'),
  h2('Architecture'), p(C.architecture), ...image('./diagrams/architecture.png', 'Figure 1. System architecture'),
  h2('Life of a booking'), p(C.states), ...image('./diagrams/states.png', 'Figure 2. Booking states'),
  h2('Data model'), p(C.dataModel), ...image('./diagrams/data.png', 'Figure 3. MongoDB collections'),
  h2('Key design decisions'), ...table(['Decision', 'Why'], C.decisions, [4, 7]),
  h2('API'), p('All paths start with /api. Replies are JSON.'),
  ...table(['Method and path', 'Who', 'Purpose'], C.api, [5, 3, 5]),
  h2('Security'), ...table(['Risk', 'Protection'], C.security, [3, 8]),

  h1('4. Process and worklog'),
  h2('Scrum process'), p(C.process),
  h2('Sprint plan'),
  p('Add the real start and end dates your team used.'),
  ...table(['Sprint', 'Goal', 'Dates', 'Result at the end'], C.sprints, [1, 4, 2, 5]),
  h2('Sprint backlog by role'), ...table(['Sprint', 'Task', 'Role responsible'], C.backlog, [1, 7, 3]),
  h2('Task board'), p(C.board),
  h2('Daily worklog'), p(C.worklogNote),
  ...table(['Date', 'Member', 'Work done', 'Commit or link'], [...C.worklog.map(([date, , ...rest]) => [date, team.members[0].name, ...rest]), ...Array.from({ length: 14 }, () => ['', '', '', ''])], [2, 2, 6, 3]),

  h1('5. Test report'),
  p(`**${passed} of ${total} tests passed** in the last full run on ${ranOn}: ${apiRows.length} API tests and ${e2eRows.length} browser tests.`),
  h2('How we tested'), ...bullets(C.testing),
  h2('Defects found and fixed'), ...table(['Defect', 'Found by', 'Fix'], C.defects, [5, 2, 5]),
  h2('API test results'), ...table(['ID', 'Test', 'Result'], apiRows, [1, 9, 1]),
  h2('Browser test results'), ...table(['ID', 'Test', 'Result'], e2eRows, [1, 9, 1]),
  h2('Not tested'), ...bullets(C.notTested),

  h1('6. User guide'),
  p('Demo accounts below exist on the live site. All use the demo password on the cover page. All demo people and businesses are fictional.'),
  ...table(['Role', 'Email'], C.accounts, [4, 6]),
  ...C.guide.flatMap(([title, steps, shots]) => [h2(title), ...numbered(steps), ...shots.flatMap(([file, cap]) => image(`./screenshots/${file}.png`, cap, file.includes('mobile') ? 230 : 560))]),

  h1('7. Deployment'),
  p(C.deployment), ...numbered(C.deploySteps),
  h2('Run it on your own computer'), ...numbered(C.localSteps),

  h1('8. Limits and next steps'),
  h2('Known limits'), ...bullets(C.limits),
  h2('What we would build next'), ...bullets(C.next),
];

const heading = (size, before, after) => ({ run: { font: FONT, size, bold: true, color: TEAL }, paragraph: { spacing: { before, after }, keepNext: true } });
const list = (reference, format, text) => ({ reference, levels: [{ level: 0, format, text, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 280 } } } }] });
const doc = new Document({
  title: 'Namma Neeru: project documentation',
  features: { updateFields: false },
  styles: { default: { document: { run: { font: FONT, size: 22 } }, heading1: heading(36, 0, 180), heading2: heading(27, 280, 110) },
    paragraphStyles: [['TOC1', 70], ['TOC2', 20]].map(([id, after]) => ({ id, name: id.replace('TOC', 'toc '), basedOn: 'Normal', paragraph: { spacing: { after }, indent: { left: id === 'TOC2' ? 220 : 0 } } })) },
  numbering: { config: [list('bullets', LevelFormat.BULLET, '•'), list('numbers', LevelFormat.DECIMAL, '%1.')] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ size: 18, children: ['Namma Neeru  ', PageNumber.CURRENT] })] })] }) },
    children,
  }],
});
fs.writeFileSync(at('../submission/Namma-Neeru-Documentation.docx'), await Packer.toBuffer(doc));

// With Microsoft Word installed, fill in the contents page and save a PDF as well.
if (process.platform === 'win32') {
  const word = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', at('./finish.ps1')], { encoding: 'utf8' });
  console.log(word.status === 0 ? 'Contents page and PDF done' : `Word step skipped: ${word.stderr.trim().split('\n')[0]}\nOpen the .docx in Word and right-click the contents to update it.`);
}

// ---------- form answers, in the order of the form ----------
const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfis69uxyxHu-ydWaj8ptIV8DA1ykDmrcst8jWCFKY6FVEzRg/viewform';
const ready = (v) => (v.startsWith('FILL IN') ? '' : v);
// Names and USNs are left out of the link on purpose: personal details do not belong in a URL.
const prefill = new URLSearchParams({ usp: 'pp_url', 'entry.1189910213': C.formDescription });
if (ready(team.deployedLink)) prefill.set('entry.32570104', team.deployedLink);
if (ready(team.documentationLink)) prefill.set('entry.1433064556', team.documentationLink);
const answers = [
  ['Problem Description', C.formDescription],
  ...team.members.flatMap((m, i) => [[`Student ${i + 1} Name`, m.name], [`USN (student ${i + 1})`, m.usn]]),
  ['Section', team.section],
  ['Deployed link', team.deployedLink],
  ['Documentation Drive link (open access)', team.documentationLink],
];
fs.writeFileSync(at('../submission/FORM-ANSWERS.md'), `# Google Form answers

Copy each answer into the form, or [open the form with the description already filled in](${FORM}?${prefill}).

${answers.map(([q, a]) => `**${q}**\n\n\`\`\`text\n${a}\n\`\`\``).join('\n\n')}
`);
console.log(`Built documentation (${passed}/${total} tests passed) and form answers`);
