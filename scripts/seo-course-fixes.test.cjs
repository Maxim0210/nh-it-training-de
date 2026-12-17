// Run: node --test scripts/seo-course-fixes.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('./seo-course-fixes.cjs');
const {indexable} = require('./index-policy.json');

const root = path.join(__dirname, '..');
const page = (slug) => fs.readFileSync(path.join(root, 'kurse', `${slug}.html`), 'utf8');
const main = (html) => html.match(/<main[\s\S]*<\/main>/)[0];
// Read from the enhancer, which runs on require and therefore cannot be imported.
const RETIRED_EXAMS = [...fs.readFileSync(path.join(__dirname, 'seo-course-enhance.cjs'), 'utf8').matchAll(/^  '([a-z]+-\d+)': \{kind:/gm)].map((m) => m[1]);
const CITY = fs.readdirSync(root).filter((f) => /^it-weiterbildung-online-.+\.html$/.test(f));

test('publishedDays needs equal weekday blocks', () => {
  assert.equal(F.publishedDays([{start: '2026-12-14', end: '2026-12-17'}, {start: '2027-02-01', end: '2027-02-04'}]), 4);
  assert.equal(F.publishedDays([{start: '2026-12-14', end: '2026-12-14'}]), 1);
  assert.equal(F.publishedDays([{start: '2026-12-14', end: '2026-12-17'}, {start: '2027-02-01', end: '2027-02-05'}]), null);
  assert.equal(F.publishedDays([{start: '2026-12-17', end: '2026-12-21'}]), null); // spans a weekend
  assert.equal(F.publishedDays([{start: '2026-12-14', end: null}]), null);
  assert.equal(F.publishedDays([]), null);
});

test('fixDuration never overrides a known or contradicting duration', () => {
  const rows = [{start: '2026-12-14', end: '2026-12-16'}];
  assert.equal(F.fixDuration('<span>Dauer auf Anfrage</span>', 'x', rows), '<span>3 Tage</span>');
  assert.equal(F.fixDuration('<span>5 Tage</span>', 'x', rows), '<span>5 Tage</span>');
  assert.match(F.fixDuration('<span>Dauer auf Anfrage</span>', 'az-305-azure-solutions-architect-expert', rows), /Dauer auf Anfrage/);
});

test('retired exams were found in the enhancer', () => {
  for (const code of ['ai-900', 'az-500', 'ms-102']) assert.ok(RETIRED_EXAMS.includes(code), code);
});

test('filled-in durations still match the published dates and the catalogue', () => {
  const catalog = fs.readFileSync(path.join(root, 'kursangebote.html'), 'utf8');
  const months = {Jan: 1, Feb: 2, Mär: 3, Apr: 4, Mai: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Okt: 10, Nov: 11, Dez: 12};
  for (const slug of Object.keys(F.VENDOR_DAYS)) {
    const html = main(page(slug));
    const stated = Number(html.match(/<div class="course-hero-meta">\s*<span>(\d+) Tage?<\/span>/)?.[1]);
    const rows = [...html.matchAll(/<time datetime="([\d-]+)">([^<]*)<\/time>/g)].map(([, start, label]) => {
      const [, day, month] = [...label.matchAll(/(\d{1,2})\. ([A-Za-zä]{3})/g)].at(-1);
      return {start, end: `${label.match(/20\d\d/g).at(-1)}-${String(months[month]).padStart(2, '0')}-${day.padStart(2, '0')}`};
    });
    assert.equal(stated, rows.length ? F.publishedDays(rows) : F.catalogDays(catalog, slug) ?? stated, slug);
  }
});

test('topic label and JSON-LD topic agree on the corrected pages', () => {
  for (const [slug, old] of [['aws-cloud-practitioner-essentials', 'Cloud und Azure'], ['aws-technical-essentials', 'Cloud und Azure'], ['comptia-cloud-plus', 'Cloud und Azure'], ['pl-900-power-platform-fundamentals', 'Data, Power BI und Python']]) {
    assert.ok(!page(slug).match(/"about":\[[^\]]*\]/)[0].includes(`"${old}"`), slug);
  }
});

test('every indexable page has related courses that are indexable and current', () => {
  for (const slug of indexable) {
    if (slug === 'pl-300-power-bi-data-analyst') continue;
    const targets = F.RELATED[slug];
    assert.equal(targets?.length, 3, slug);
    assert.equal(new Set([slug, ...targets]).size, 4, `${slug}: duplicate or self link`);
    for (const t of targets) {
      assert.ok(indexable.includes(t), `${slug} -> ${t} is not indexable`);
      assert.ok(!RETIRED_EXAMS.some((code) => t.startsWith(`${code}-`)), `${slug} -> ${t} is retired`);
      assert.ok(main(page(slug)).includes(`href="../kurse/${t}.html"`), `${slug}: link to ${t} missing`);
    }
  }
});

test('every indexable page is linked from at least one other course page, except retired exams', () => {
  const linked = new Set(Object.values(F.RELATED).flat());
  const orphans = indexable.filter((s) => !linked.has(s) && !RETIRED_EXAMS.some((c) => s.startsWith(`${c}-`)));
  assert.deepEqual(orphans, []);
});

test('pages do not promise dates they do not show', () => {
  for (const slug of indexable) {
    const m = main(page(slug));
    if (m.includes('Die nächsten Termine stehen oben')) assert.match(m, /data-course-start=/, slug);
  }
});

test('caption follows the topic label, and the old wording is gone', () => {
  for (const slug of indexable) {
    const html = page(slug);
    assert.ok(!html.includes('Agile SCRUM'), slug);
    const theme = main(html).match(/<p class="eyebrow">[^<|]*\|\s*([^<]*?)\s*<\/p>/)?.[1];
    const caption = main(html).match(/<strong>([^<]*): Kursinhalte, Format und Beratung<\/strong>/)?.[1];
    if (caption && theme !== 'KI und Cloud') assert.equal(caption, theme, slug);
  }
});

test('fixCards touches only cards of one course', () => {
  const card = (slug) => `<article><p>Cloud und Azure: Dauer auf Anfrage</p><a href="../kurse/${slug}.html">x</a></article>`;
  const days = (slug) => (slug === 'a' ? '4 Tage' : null);
  assert.equal(F.fixCards(card('a') + card('b'), days), card('a').replace('Dauer auf Anfrage', '4 Tage') + card('b'));
  const mixed = '<article>Dauer auf Anfrage <a href="kurse/a.html">a</a><a href="kurse/b.html">b</a></article>';
  assert.equal(F.fixCards(mixed, days), mixed);
});

test('catalogue and topic cards show the duration of the course page', () => {
  const files = ['kurskatalog.html', ...CITY, ...fs.readdirSync(path.join(root, 'trainings')).filter((f) => /^(brand|thema)-/.test(f)).map((f) => `trainings/${f}`)];
  const known = (slug) => page(slug).match(/<div class="course-hero-meta">\s*<span>(\d+ Tage?)<\/span>/)?.[1];
  for (const file of files) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(F.fixCards(html, (slug) => (indexable.includes(slug) ? known(slug) : null)), html, file);
  }
});

test('descriptions of indexable pages are unique, long enough and repeat the duration shown', () => {
  const seen = new Map();
  for (const slug of indexable) {
    const html = page(slug);
    const d = html.match(/<meta name="description" content="([^"]*)"/)[1];
    const length = d.replace(/&[a-z]+;/g, '&').length;
    assert.ok(length >= 120 && length <= 160, `${slug}: ${length}`);
    assert.ok(!seen.has(d), `${slug} = ${seen.get(d)}`);
    seen.set(d, slug);
    assert.equal(html.match(/<meta property="og:description" content="([^"]*)"/)?.[1] ?? d, d, slug);
    const said = d.match(/(\d+) Tage?\b/)?.[0];
    const shown = html.match(/<li>Dauer: ([^<]+)<\/li>/)?.[1];
    if (said && shown) assert.equal(said, shown, slug);
  }
});

test('dates of courses with an owner duration have that length, on the page and in the catalogue', () => {
  const catalog = fs.readFileSync(path.join(root, 'kursangebote.html'), 'utf8').match(/<article class="verified-course"[\s\S]*?<\/article>/g);
  for (const [slug, days] of Object.entries(F.OWNER_DAYS)) {
    assert.match(page(slug), new RegExp(`<li>Dauer: ${days} Tage</li>`));
    const cards = catalog.filter((c) => c.includes(`"kurse/${slug}.html"`));
    assert.ok(cards.length, slug);
    for (const html of [page(slug), ...cards]) {
      const labels = [...html.matchAll(/<li data-course-start[^>]*>[\s\S]*?<time[^>]*>([^<]+)</g)].map((m) => m[1]);
      assert.ok(labels.length, slug);
      assert.equal(new Set(labels).size, labels.length, `${slug}: date shown twice`);
      for (const label of labels) {
        const [, from, month, to, endMonth] = label.match(/^(\d+)\. (\S+) - (\d+)\. (\S+)/);
        assert.equal(month, endMonth, label);
        assert.equal(to - from + 1, days, label);
      }
    }
  }
});
