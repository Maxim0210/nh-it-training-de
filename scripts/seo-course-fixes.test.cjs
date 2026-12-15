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
const RETIRED_EXAMS = ['ai-900', 'az-500', 'ms-102'];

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
  const files = ['kurskatalog.html', ...fs.readdirSync(path.join(root, 'trainings')).filter((f) => /^(brand|thema)-/.test(f)).map((f) => `trainings/${f}`)];
  const known = (slug) => page(slug).match(/<div class="course-hero-meta">\s*<span>(\d+ Tage?)<\/span>/)?.[1];
  for (const file of files) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(F.fixCards(html, (slug) => (indexable.includes(slug) ? known(slug) : null)), html, file);
  }
});
