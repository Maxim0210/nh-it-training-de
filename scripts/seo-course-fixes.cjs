// Content corrections for the indexable course pages (2026-12-15). Pure string functions, safe to rerun.
const {related: RELATED} = require('./related-courses.json');

const UNKNOWN = 'Dauer auf Anfrage';

// Duration of the official Microsoft course, read from learn.microsoft.com/en-us/training/courses/<code>t00 on 2026-12-15.
const VENDOR_DAYS = {
  'az-140-azure-virtual-desktop-specialty': 4,
  'az-305-azure-solutions-architect-expert': 4,
  'az-700-azure-network-engineer-associate': 3,
  'dp-300-azure-database-administrator-associate': 4,
  'md-102-endpoint-administrator-associate': 5,
  'ms-700-managing-microsoft-teams': 4,
  'pl-900-power-platform-fundamentals': 1,
  'sc-100-cybersecurity-architect-expert': 4,
  'sc-200-security-operations-analyst-associate': 4,
  'sc-900-security-compliance-identity-fundamentals': 1,
};
const dayLabel = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

// The topic label in the hero decides the topic link at the end of the page.
const TOPIC_LINKS = {
  Cloud: ['thema-cloud', 'Cloud und Azure'],
  'Cloud und Azure': ['thema-cloud', 'Cloud und Azure'],
  Cybersecurity: ['thema-security', 'Cybersecurity'],
  'Data, Power BI und Python': ['thema-data', 'Data, Power BI und Python'],
  'Power Platform': ['thema-data', 'Data, Power BI und Python'],
  'Governance, Risiko und Compliance': ['thema-compliance', 'Governance, Risiko und Compliance'],
  'Networking, Linux und Virtualisierung': ['thema-network', 'Networking, Linux und Virtualisierung'],
  'Office und Microsoft 365': ['thema-office', 'Office und Microsoft 365'],
  'Microsoft 365': ['thema-office', 'Office und Microsoft 365'],
};

// AWS and vendor-neutral courses are not Azure courses; PL-900 no longer covers Power BI.
const THEME_FIXES = {
  'aws-cloud-practitioner-essentials': ['Cloud und Azure', 'Cloud'],
  'aws-technical-essentials': ['Cloud und Azure', 'Cloud'],
  'comptia-cloud-plus': ['Cloud und Azure', 'Cloud'],
  'pl-900-power-platform-fundamentals': ['Data, Power BI und Python', 'Power Platform'],
};

// Wording fixes that also apply to the catalogue, brand and topic pages.
const TEXT_FIXES = [
  ['EXIN Agile SCRUM', 'EXIN Agile Scrum'],
  ['Grundlagen zu Power Apps, Power Automate, Power BI, Dataverse und Low-Code-Prozessen.', 'Grundlagen zu Power Apps, Power Automate, Power Pages, Dataverse und Agents in Copilot Studio.'],
];
const LIST_PAGES = ['kurskatalog.html', 'trainings/advanced-search.html', 'trainings/arbeitnehmer.html', 'trainings/brand-exin.html', 'trainings/brand-microsoft.html', 'trainings/thema-data.html', 'trainings/thema-devops.html', 'trainings/thema-office.html', 'trainings/thema-pm.html'];
const fixText = (html) => TEXT_FIXES.reduce((out, [from, to]) => out.split(from).join(to), html);

// Days of the published dates, or null unless every row is one block of weekdays of the same length.
function publishedDays(rows) {
  const lengths = new Set(rows.map(({start, end}) => {
    if (!end) return 0;
    const from = Date.parse(`${start}T00:00:00Z`);
    const days = Math.round((Date.parse(`${end}T00:00:00Z`) - from) / 864e5) + 1;
    const first = new Date(from).getUTCDay();
    return days >= 1 && first >= 1 && first + days - 1 <= 5 ? days : 0;
  }));
  const [days] = lengths;
  return lengths.size === 1 && days ? days : null;
}

// Duration the own catalogue (kursangebote.html) states for this course page, or null.
function catalogDays(catalog, slug) {
  const cards = (catalog.match(/<article class="verified-course"[\s\S]*?<\/article>/g) || []).filter((c) => c.includes(`"kurse/${slug}.html"`));
  const days = new Set(cards.map((c) => Number(c.match(/\b(\d+) Tage? ·/)?.[1] || 0)));
  const [only] = days;
  return days.size === 1 && only ? only : null;
}

// Only fills in a duration the page does not know yet, from the dates or else the own catalogue, and
// never against the vendor. It is not reset later, so the test compares it with the dates on every run.
function fixDuration(html, slug, rows, catalog = '') {
  if (!html.includes(UNKNOWN)) return html;
  const days = rows.length ? publishedDays(rows) : catalogDays(catalog, slug);
  const vendor = VENDOR_DAYS[slug];
  if (!days || (vendor && vendor !== days)) return html;
  return html.split(UNKNOWN).join(dayLabel(days));
}

function fixThemeBefore(html, slug) {
  const fix = THEME_FIXES[slug];
  if (!fix) return html;
  const [from, to] = fix;
  return html
    .replace(/(<p class="eyebrow">[^<|]*\| )([^<]*)(<\/p>)/, (m, a, theme, b) => (theme === from ? a + to + b : m))
    .replace(/"about":\[[^\]]*\]/g, (m) => `"about":${JSON.stringify([...new Set(JSON.parse(m.slice(8)).map((t) => (t === from ? to : t)))])}`);
}

// Caption and topic link follow the topic label in the hero.
function fixTheme(html) {
  const theme = html.match(/<p class="eyebrow">[^<|]*\|\s*([^<]*?)\s*<\/p>/)?.[1];
  const link = TOPIC_LINKS[theme];
  if (!link) return html;
  return html
    .replace(/<strong>[^<]*: Kursinhalte, Format und Beratung<\/strong>/, () => `<strong>${theme}: Kursinhalte, Format und Beratung</strong>`)
    .replace(/(<div class="seo-course-links">[\s\S]*?)<a href="\.\.\/trainings\/thema-[a-z]+\.html">[^<]*<\/a>/, (m, a) => `${a}<a href="../trainings/${link[0]}.html">Kurse zu ${link[1]}</a>`);
}

// titleOf(slug) returns the escaped h1 of the target page.
function fixRelated(html, slug, titleOf) {
  const targets = RELATED[slug];
  if (!targets) return html;
  const links = targets.map((t) => `<a href="../kurse/${t}.html">${titleOf(t)}</a>`).join('');
  return html.replace(/<div class="related-courses"><h2>Passende (?:Anschlusskurse|weitere Kurse)<\/h2>[\s\S]*?<\/div>/, () => `<div class="related-courses"><h2>Passende weitere Kurse</h2>${links}</div>`);
}

// Cards and table rows repeat duration and topic of one course; keep them equal to its page.
// durationOf(slug) returns the duration shown on the course page.
function fixCards(html, durationOf) {
  return html.replace(/<(article|tr)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1>/g, (block) => {
    const slugs = new Set([...block.matchAll(/href="(?:\.\.\/)?kurse\/([^"#?]+)\.html"/g)].map((m) => m[1]));
    if (slugs.size !== 1) return block;
    const [slug] = slugs;
    const duration = durationOf(slug);
    let out = duration ? block.split(UNKNOWN).join(duration) : block;
    const theme = THEME_FIXES[slug];
    if (theme) out = out.split(`<p>${theme[0]}: `).join(`<p>${theme[1]}: `).split(`<td>${theme[0]}</td>`).join(`<td>${theme[1]}</td>`);
    return out;
  });
}

// A search snippet should not open with a missing fact.
const fixDescription = (html) => html.replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content="[^"]*?): Dauer auf Anfrage, /g, '$1: ');

// Short template snippets ("Online-Training, Agenda und Beratung anfragen") get the subject of the course
// instead. Built only from the heading, the intro and the fact list of the same page, and rebuilt on every
// run so that a changed duration or language is followed.
const DESCRIPTION_ENDS = [' Beratung und Angebot bei New Horizons München.', ' Beratung und Angebot bei New Horizons.', ' Beratung bei New Horizons.', ' Beratung anfragen.', ''];
const plainLength = (s) => s.replace(/&[a-z]+;|&#\d+;/g, '&').length;
function fillDescription(html) {
  const current = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  const clean = (m) => (m?.[1] || '').replace(/<[^>]+>/g, '').replace(/"/g, '&quot;').replace(/\s+/g, ' ').trim();
  const title = clean(html.match(/<h1>([\s\S]*?)<\/h1>/));
  const intro = clean(html.match(/<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/));
  if (!current || !title || !intro) return html;
  const head = `${title}: ${intro}`;
  if (plainLength(current) >= 120 && !current.startsWith(head)) return html;
  const facts = clean(html.match(/<ul class="course-facts">([\s\S]*?)<\/ul>/)?.[1].replace(/<\/li>/g, '|').match(/([\s\S]*)/));
  const fact = (name) => facts.match(new RegExp(`${name}: ([^|]+)`))?.[1].trim();
  const days = fact('Dauer'), language = fact('Sprache');
  const known = days && !/Anfrage/.test(days) ? days : '';
  const spoken = language ? `auf ${language}` : '';
  // The fullest version that fits into a search snippet wins.
  const details = [[known, spoken].filter(Boolean).join(' '), known, ''].map((d) => (d ? ` ${d[0].toUpperCase()}${d.slice(1)}.` : ''));
  const next = details.flatMap((d) => DESCRIPTION_ENDS.map((end) => head + d + end)).find((d) => plainLength(d) <= 160);
  if (!next) return html;
  return html.replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"/g, (m, start) => `${start}${next}"`);
}

// Owner decision, 2026-12-17: AZ-104 is a 4-day course. The source also lists 5-day dates; they keep their
// start and are shown with 4 days. A date that then appears twice is shown once.
const OWNER_DAYS = {'az-104-microsoft-azure-administrator': 4};
// rowDays(start, label) returns the length of a date row in days, or null when it cannot be read.
function setOwnerLength(html, slug, rowDays) {
  const days = OWNER_DAYS[slug];
  if (!days) return html;
  const seen = new Set();
  return html.replace(/<li data-course-start="(\d{4}-\d{2}-\d{2})"[^>]*>[\s\S]*?<\/li>/g, (row, start) => {
    const now = rowDays(start, row.match(/<time[\s\S]*?<\/time>/)?.[0] || '');
    let out = row;
    if (now && now !== days) {
      out = row.replace(/(<time[^>]*>\d+\. (\S+) - )(\d+)(\. (\S+))/, (m, a, month, end, b, endMonth) => {
        const last = Number(start.slice(8)) + days - 1;
        if (month !== endMonth || last > 28) throw new Error(`${slug}: shorten ${start} by hand`);
        return a + String(last).padStart(2, '0') + b;
      });
    }
    if (seen.has(out)) return '';
    seen.add(out);
    return out;
  });
}
// Same rule for the catalogue cards that link to these course pages.
const setOwnerLengthInCatalog = (html, rowDays) => html.replace(/<article class="verified-course"[\s\S]*?<\/article>/g, (card) => {
  const slug = Object.keys(OWNER_DAYS).find((key) => card.includes(`"kurse/${key}.html"`));
  return slug ? setOwnerLength(card, slug, rowDays) : card;
});

module.exports = {LIST_PAGES, RELATED, UNKNOWN, VENDOR_DAYS, OWNER_DAYS, catalogDays, fixCards, fillDescription, fixDescription, fixDuration, fixRelated, fixText, fixTheme, fixThemeBefore, publishedDays, setOwnerLength, setOwnerLengthInCatalog};
