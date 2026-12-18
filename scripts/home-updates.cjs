// Daily refresh of the homepage blocks "Last-Minute-Kurse" and "Webinare".
// Sources: the public last-minute module and the events page of newhorizons.de,
// checked against the collected course records in .qa/official-courses.json.
// Own webinars from scripts/own-webinars.json come first. Nothing is invented:
// a last-minute card is only shown when the same start exists in the collected
// records, and a webinar only with title, date, time and an allowed sign-up link.
const fs = require('node:fs');
const path = require('node:path');

const SOURCE = 'https://www.newhorizons.de';
const LINK_HOSTS = ['events.teams.microsoft.com', 'www.newhorizons.de', 'newhorizons.de', 'kurzlinks.de'];
const MAX_ITEMS = 6;
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const ENTITIES = {amp: '&', nbsp: ' ', quot: '"', lt: '<', gt: '>', apos: "'", reg: '', bdquo: '„', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', ndash: '–', mdash: '—', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß'};
const decode = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([A-Za-z]+);/g, (m, n) => n in ENTITIES ? ENTITIES[n] : m);
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/®/g, '').replace(/\s+/g, ' ').trim();
const hasEntity = s => /&#?\w+;/.test(s);
const addDays = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const normalize = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Offset of Europe/Berlin on the given day, e.g. "+01:00": at noon, or at the
// start of the day (the clocks change at 01:00 UTC, after local midnight).
function berlinOffset(iso, atMidnight = false) {
  const part = new Intl.DateTimeFormat('en', {timeZone: 'Europe/Berlin', timeZoneName: 'longOffset'})
    .formatToParts(new Date(Date.parse(iso + 'T12:00:00Z') - (atMidnight ? 12.5 * 36e5 : 0))).find(p => p.type === 'timeZoneName').value;
  return part.replace('GMT', '') || '+00:00';
}

function parseLastMinute(html) {
  const start = html.lastIndexOf('lmc-module__title');
  if (start < 0) return null; // module missing: the caller reports it
  const cards = html.slice(start).split('lmc-card__content').slice(1);
  return cards.flatMap(card => {
    const link = card.match(/lmc-card__title-link"\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    const date = text(card.split('lmc-card__actions')[0]).match(/\b(\d{2})\.(\d{2})\.(20\d{2})\b/);
    if (!link || !date || !link[1].startsWith('/trainings/topics/')) return [];
    return [{path: link[1], title: text(link[2]), start: `${date[3]}-${date[2]}-${date[1]}`}];
  });
}

function parseWebinars(html, today) {
  const found = [];
  const box = /<h4[^>]*>([^<]{1,120})<\/h4>\s*<p>([\s\S]*?)<\/p>\s*<a\s+href="([^"]+)"[^>]*title="([^"]*)"/g;
  for (const m of html.matchAll(box)) {
    if (!/webinar/i.test(m[4] + ' ' + m[1])) continue;
    const when = text(m[2]).match(/^(\d{1,2})\.\s*([A-Za-zäöü]+)\s*(20\d{2})?\s*\|\s*(\d{1,2}):(\d{2})\s*Uhr$/);
    const month = when ? MONTHS.indexOf(when[2].toLowerCase()) : -1;
    let url; try { url = new URL(decode(m[3])); } catch { continue; }
    if (!when || month < 0 || url.protocol !== 'https:' || !LINK_HOSTS.includes(url.hostname)) continue;
    const day = String(when[1]).padStart(2, '0'), mon = String(month + 1).padStart(2, '0');
    // The source gives no year: take the next such day from today on.
    let year = when[3] ? Number(when[3]) : Number(today.slice(0, 4));
    if (!when[3] && `${year}-${mon}-${day}` < today) year++;
    const date = `${year}-${mon}-${day}`;
    if (new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) !== date) continue;
    // A past event still listed would otherwise move a year ahead.
    if (!when[3] && date > addDays(today, 183)) continue;
    if (hasEntity(text(m[1])) || text(m[1]).length < 3) continue;
    found.push({title: text(m[1]), start: `${date}T${when[4].padStart(2, '0')}:${when[5]}:00${berlinOffset(date)}`, url: url.href, teams: url.hostname === 'events.teams.microsoft.com'});
  }
  return found;
}

function webinarHtml(w) {
  const d = new Date(w.start);
  const label = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', year: 'numeric'}).format(d)
    + ', ' + new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit'}).format(d) + ' Uhr';
  const zone = w.start.endsWith('+02:00') ? 'MESZ' : 'MEZ';
  const facts = [w.minutes ? `${w.minutes} Minuten` : null, `deutsche Ortszeit (${zone})`].filter(Boolean).join(' · ');
  return `<article class="webinar-feature" data-webinar data-expires="${esc(w.start)}">
              <div class="webinar-topline"><span class="webinar-live">${w.free ? 'Kostenfreies Live-Webinar' : 'Live-Webinar'}</span>${w.teams ? '<span>Microsoft Teams</span>' : ''}</div>
              <h3>${esc(w.title)}</h3>
              <p><time datetime="${esc(w.start)}">${esc(label)}</time> · ${facts}</p>${w.text ? `\n              <p>${esc(w.text)}</p>` : ''}
              <a class="button primary" href="${esc(w.url)}">Zum Webinar anmelden</a>
            </article>`;
}

function itemHtml(i) {
  const [y, m, d] = i.start.split('-');
  return `            <li data-expires="${i.start}T00:00:00${berlinOffset(i.start, true)}"><a href="${esc(i.href)}">${esc(i.title)}</a><span><time datetime="${i.start}">${d}.${m}.${y}</time> · ${esc(i.delivery)}</span></li>`;
}

// official: parsed .qa/official-courses.json; cards: parseLastMinute result;
// pages: [{file:'kurse/x.html', title:'H1'}]; indexable: slugs; helpers from the renderer.
function buildItems({official, cards, pages, aliases, indexable, today, startDate, delivery}) {
  const byTitle = new Map();
  for (const p of pages) { const k = normalize(p.title); byTitle.set(k, byTitle.has(k) ? null : p); }
  const local = c => byTitle.get(normalize(c.title)) || (aliases[c.title] ? pages.find(p => p.file === 'kurse/' + aliases[c.title]) : null) || null;
  const starts = c => c.dates.filter(d => d.center === 'HAM').map(d => ({start: startDate(d.date), delivery: delivery(d.format)})).filter(d => d.start && d.start > today).sort((a, b) => a.start.localeCompare(b.start));
  const item = (c, s) => { const p = local(c); return {start: s.start, delivery: s.delivery, title: p ? p.title : c.title, href: p ? p.file : `kursangebote.html#course-${c.id}`, key: (c.id || c.source) + s.start}; };
  const items = [], skipped = [];
  for (const card of cards || []) {
    const c = official.courses.find(c => new URL(c.source).pathname === card.path || new URL(c.canonical).pathname === card.path);
    const s = c && starts(c).find(s => s.start === card.start);
    if (!s || !(local(c) || c.id)) { skipped.push(card); continue; }
    const next = item(c, s);
    if (!items.some(i => i.key === next.key)) items.push(next);
  }
  const fill = official.courses.filter(c => { const p = local(c); return p && indexable.includes(path.basename(p.file, '.html')); })
    .flatMap(c => starts(c).slice(0, 1).map(s => item(c, s))).sort((a, b) => a.start.localeCompare(b.start));
  for (const f of fill) if (items.length < MAX_ITEMS && !items.some(i => i.key === f.key)) items.push(f);
  return {items: items.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, 'de')).slice(0, MAX_ITEMS), skipped};
}

function applyHome(home, {items, webinar, today}) {
  const list = /(<ul class="course-start-list">)[\s\S]*?\s*(<\/ul>)/;
  if (!list.test(home)) throw Error('Homepage list not found: no change');
  if (items.length) home = home.replace(list, (_, a, b) => a + '\n' + items.map(itemHtml).join('\n') + '\n            ' + b)
    .replace('data-courses-empty>', 'data-courses-empty hidden>');
  if (webinar) {
    const column = /(<div class="webinar-column">\s*)(?:<article class="webinar-feature" data-webinar[\s\S]*?<\/article>\s*)*(<div class="webinar-feature" data-webinar-empty)/;
    if (!column.test(home)) throw Error('Homepage webinar block not found: no change');
    const replaced = home.replace(column, (_, a, b) => a + webinarHtml(webinar) + '\n            ' + b);
    // The check date only moves when the entry itself changed, so an unchanged day makes no diff.
    if (replaced !== home) home = replaced.replace(/<!-- Webinar verified[^>]*-->/, `<!-- Webinar verified against the official event page on ${today}. -->`);
  }
  return home;
}

async function fetchText(url) {
  const r = await fetch(url, {signal: AbortSignal.timeout(45000), headers: {'user-agent': 'Mozilla/5.0 (nh-it-training.de course sync)'}});
  if (!r.ok) throw Error(`HTTP ${r.status} ${url}`);
  return r.text();
}

async function main() {
  const today = process.argv.find(a => a.startsWith('--date='))?.slice(7);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || '')) throw Error('Pass the verified date as --date=YYYY-MM-DD');
  const {startDate, delivery} = require('./render-official-courses.cjs');
  const official = JSON.parse(fs.readFileSync('.qa/official-courses.json', 'utf8'));
  if (official.checkedAt !== today || official.errors.length || official.courses.length < 200) throw Error('Course records are not from today or incomplete: no change');
  const warnings = [];
  const get = async (url, what) => { try { return await fetchText(url); } catch (e) { warnings.push(`${what}: ${e.message}`); return null; } };
  const homeSource = await get(SOURCE + '/', 'Last-Minute-Quelle');
  const eventSource = await get(SOURCE + '/ueber-uns/events', 'Webinar-Quelle');
  const cards = homeSource ? parseLastMinute(homeSource) : null;
  if (homeSource && cards === null) warnings.push('Last-Minute-Modul auf newhorizons.de nicht gefunden');
  if (cards && !cards.length) warnings.push('Last-Minute-Modul ohne lesbare Kurse: leer oder Aufbau geändert');
  const pages = fs.readdirSync('kurse').filter(f => f.endsWith('.html')).map(f => ({file: 'kurse/' + f, title: text(fs.readFileSync('kurse/' + f, 'utf8').match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] || '')}));
  const {items, skipped} = buildItems({official, cards, pages, aliases: require('./course-aliases.json'), indexable: require('./index-policy.json').indexable, today, startDate, delivery});
  for (const s of skipped) warnings.push(`Last-Minute-Kurs ohne bestätigten Termin ausgelassen: ${s.title} ${s.start}`);
  const ownFile = path.join(__dirname, 'own-webinars.json');
  const own = fs.existsSync(ownFile) ? JSON.parse(fs.readFileSync(ownFile, 'utf8')).webinars : [];
  const upcoming = list => list.filter(w => w.start.slice(0, 10) >= today) // today's webinar stays until the page hides it at its start.sort((a, b) => a.start.localeCompare(b.start));
  const webinar = upcoming(own)[0] || upcoming(eventSource ? parseWebinars(eventSource, today) : [])[0] || null;
  const before = fs.readFileSync('index.html', 'utf8');
  const after = applyHome(before, {items, webinar, today});
  if (after !== before) fs.writeFileSync('index.html', after);
  console.log(JSON.stringify({changed: after !== before, lastMinuteCards: cards?.length ?? null, items: items.map(i => `${i.start} ${i.title}`), webinar: webinar ? `${webinar.start} ${webinar.title}` : null, warnings}, null, 1));
}

module.exports = {parseLastMinute, parseWebinars, buildItems, applyHome, webinarHtml, itemHtml, berlinOffset};
if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
