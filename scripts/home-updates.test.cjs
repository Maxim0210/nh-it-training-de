const test = require('node:test');
const assert = require('node:assert/strict');
const {parseLastMinute, parseWebinars, buildItems, applyHome, berlinOffset} = require('./home-updates.cjs');

const card = (href, title, date) => `<div class="lmc-card__content"><h4 class="lmc-card__title"><a class="lmc-card__title-link" href="${href}"> ${title} </a></h4><div class="lmc-card__meta"> 100% Förderung ${date} 2 Tage </div><div class="lmc-card__actions"><a class="lmc-card__cta" href="${href}"></a></div></div>`;
const lmc = cards => `<h2 class="lmc-module__title">Last Minute Kurse</h2><div class="lmc-results">${cards.join('')}</div>`;
const event = (title, when, href) => `<h4 class="hl3"> ${title} </h4> <p>${when}</p> <a href="${href}" target="_blank" title="Webinar - ${title}" class="nh-button">Jetzt anmelden</a>`;
const startDate = s => s, delivery = () => 'Online-Teilnahme';
const course = (id, title, slug, dates) => ({id, title, source: 'https://www.newhorizons.de/trainings/topics/x/' + slug, canonical: 'https://www.newhorizons.de/trainings/topics/x/' + slug, dates: dates.map(date => ({center: 'HAM', date, format: 'Virtual'}))});
const home = `<!-- Webinar verified against official event and registration pages on 2026-11-09. -->
<div class="webinar-column">
  <article class="webinar-feature" data-webinar data-expires="2026-12-09T12:00:00+01:00"><h3>Alt</h3></article>
  <div class="webinar-feature" data-webinar-empty hidden></div>
</div>
<ul class="course-start-list">
  <li data-expires="2027-01-04T00:00:00+01:00"><a href="kurse/alt.html">Alt</a></li>
</ul>
<p class="upcoming-empty" data-courses-empty>leer</p>`;

test('last-minute cards: path, title and date; missing module is reported as null', () => {
  assert.deepEqual(parseLastMinute(lmc([card('/trainings/topics/x/a', 'Kurs A®', '21.12.2026'), card('https://evil.example/x', 'Fremd', '21.12.2026')])), [{path: '/trainings/topics/x/a', title: 'Kurs A', start: '2026-12-21'}]);
  assert.equal(parseLastMinute('<p>nichts</p>'), null);
});

test('webinar: year is inferred, foreign sign-up hosts and broken dates are dropped', () => {
  const html = "<h4>Aktuelle Events</h4><script>[{\"a\":1}]</script>" + event('NIS2 in der Praxis', '20. Januar | 13:00 Uhr', 'https://events.teams.microsoft.com/event/abc') + event('Fremd', '21. Januar | 13:00 Uhr', 'https://evil.example/a') + event('Kaputt', '31. Februar | 13:00 Uhr', 'https://kurzlinks.de/x');
  assert.deepEqual(parseWebinars(html, '2026-12-18'), [{title: 'NIS2 in der Praxis', start: '2027-01-20T13:00:00+01:00', url: 'https://events.teams.microsoft.com/event/abc', teams: true}]);
  assert.equal(parseWebinars(event('Sommer', '20. Juli | 9:30 Uhr', 'https://kurzlinks.de/x'), '2027-07-01')[0].start, '2027-07-20T09:30:00+02:00');
  assert.equal(berlinOffset('2027-03-28'), '+02:00');
});

test('items: a card needs the same start in the records; filled up with indexable courses, sorted, capped', () => {
  const official = {courses: [course(1, 'Kurs A', 'a', ['2026-12-21', '2027-02-01']), course(2, 'Kurs B', 'b', ['2026-12-22']), course(3, 'Kurs C', 'c', ['2027-01-11', '2027-03-01']), course(4, 'Kurs D', 'd', ['2026-12-18'])]};
  const pages = [{file: 'kurse/kurs-c.html', title: 'Kurs C'}, {file: 'kurse/kurs-d.html', title: 'Kurs D'}];
  const {items, skipped} = buildItems({official, cards: [{path: '/trainings/topics/x/a', title: 'Kurs A', start: '2026-12-21'}, {path: '/trainings/topics/x/b', title: 'Kurs B', start: '2026-12-23'}, {path: '/trainings/topics/x/zz', title: 'Unbekannt', start: '2026-12-21'}], pages, aliases: {}, indexable: ['kurs-c', 'kurs-d'], today: '2026-12-18', startDate, delivery});
  assert.deepEqual(items.map(i => [i.start, i.title, i.href]), [['2026-12-21', 'Kurs A', 'kursangebote.html#course-1'], ['2027-01-11', 'Kurs C', 'kurse/kurs-c.html']]);
  assert.deepEqual(skipped.map(s => s.title), ['Kurs B', 'Unbekannt']);
});

test('homepage: list and webinar are replaced, nothing changes without data, unknown layout stops', () => {
  const items = [{start: '2026-12-21', title: 'Kurs <A>', href: 'kursangebote.html#course-1', delivery: 'Online-Teilnahme'}];
  const webinar = {title: 'NIS2 in der Praxis', start: '2027-01-20T13:00:00+01:00', url: 'https://events.teams.microsoft.com/event/abc', teams: true};
  const out = applyHome(home, {items, webinar, today: '2026-12-18'});
  assert.match(out, /<li data-expires="2026-12-21T00:00:00\+01:00"><a href="kursangebote.html#course-1">Kurs &lt;A&gt;<\/a><span><time datetime="2026-12-21">21.12.2026<\/time> · Online-Teilnahme<\/span><\/li>/);
  assert.ok(!out.includes('kurse/alt.html') && !out.includes('<h3>Alt</h3>'));
  assert.match(out, /data-webinar data-expires="2027-01-20T13:00:00\+01:00"[\s\S]*20\. Januar 2027, 13:00 Uhr[\s\S]*Zum Webinar anmelden<\/a>\s*<\/article>\s*<div class="webinar-feature" data-webinar-empty/);
  assert.match(out, /data-courses-empty hidden>/);
  assert.match(out, /verified against the official event page on 2026-12-18/);
  assert.equal(applyHome(home, {items: [], webinar: null, today: '2026-12-18'}), home);
  assert.equal(applyHome(out, {items, webinar, today: '2026-12-18'}), out);
  assert.throws(() => applyHome('<p>anders</p>', {items, webinar, today: '2026-12-18'}));
});

test('review findings: old events, escaped links, entities, duplicates, DST, one-line list', () => {
  const teams = 'https://events.teams.microsoft.com/event/x';
  assert.deepEqual(parseWebinars(event('Altes Webinar', '17. Dezember | 13:00 Uhr', teams), '2026-12-18'), []);
  assert.equal(parseWebinars(event('Mit Parametern', '20. Januar | 13:00 Uhr', teams + '?a=1&amp;b=2'), '2026-12-18')[0].url, teams + '?a=1&b=2');
  assert.equal(parseWebinars(event('&bdquo;NIS2&ldquo; &#43; KI', '20. Januar | 13:00 Uhr', teams), '2026-12-18')[0].title, '„NIS2“ + KI');
  assert.deepEqual(parseWebinars(event('NIS2 &unbekannt; KI', '20. Januar | 13:00 Uhr', teams), '2026-12-18'), []);
  const official = {courses: [course(1, 'Kurs A', 'a', ['2026-12-21'])]};
  const c = {path: '/trainings/topics/x/a', title: 'Kurs A', start: '2026-12-21'};
  assert.equal(buildItems({official, cards: [c, c], pages: [], aliases: {}, indexable: [], today: '2026-12-18', startDate, delivery}).items.length, 1);
  assert.equal(berlinOffset('2027-03-28', true), '+01:00');
  assert.equal(berlinOffset('2027-10-31', true), '+02:00');
  const oneLine = '<div class="webinar-column"><div class="webinar-feature" data-webinar-empty hidden></div></div><ul class="course-start-list"></ul><section>bleibt</section><p data-courses-empty>leer</p><ul>\n</ul>';
  const out = applyHome(oneLine, {items: [{start: '2026-12-21', title: 'Kurs A', href: 'kurse/a.html', delivery: 'Online-Teilnahme'}], webinar: null, today: '2026-12-18'});
  assert.ok(out.includes('<section>bleibt</section>') && out.includes('kurse/a.html'));
});
