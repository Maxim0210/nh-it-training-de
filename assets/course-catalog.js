(() => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  document.querySelectorAll('[data-course-start]').forEach(row => {
    if (row.dataset.courseStart <= today) row.remove();
  });
  document.querySelectorAll('.verified-starts').forEach(list => {
    if (!list.children.length) {
      const message = document.createElement('p');
      message.textContent = 'Weitere Termine und Preise auf Anfrage.';
      list.replaceWith(message);
    }
  });
  const query = document.querySelector('#catalog-query');
  if (!query) return;
  const format = document.querySelector('#catalog-format');
  const topic = document.querySelector('#catalog-topic');
  const cards = [...document.querySelectorAll('[data-catalog-course]')];
  const params = new URLSearchParams(location.search);
  query.value = params.get('q') || '';
  if (['online', 'venue', 'request'].includes(params.get('format'))) format.value = params.get('format');
  if (topic && [...topic.options].some(option => option.value === params.get('topic'))) topic.value = params.get('topic');
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const list = document.querySelector(".verified-catalog");
  const countLine = document.querySelector("#catalog-count");
  const fmt = iso => iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(0, 4);
  // Kurse mit Termin zuerst, dazu der naechste Start als Zeile auf der Karte
  cards.forEach(card => {
    const next = card.querySelector("[data-course-start]");
    if (!next) return;
    card.dataset.next = next.dataset.courseStart;
    const summary = card.querySelector("summary");
    const start = document.createElement("span");
    start.className = "catalog-next";
    start.textContent = "Nächster Start " + fmt(next.dataset.courseStart);
    summary.textContent = "Termine und Preise";
    summary.prepend(start);
  });
  const sorted = [...cards].sort((x, y) => (x.dataset.next || "9999").localeCompare(y.dataset.next || "9999"));
  list.append(...sorted);
  // Themenuebersicht statt der ganzen Liste, solange nichts gewaehlt ist
  let showAll = false;
  const overview = document.createElement("nav");
  overview.className = "catalog-topics";
  overview.setAttribute("aria-label", "Themen");
  [...topic.options].filter(option => option.value).forEach(option => {
    const own = cards.filter(card => card.dataset.topic === option.value);
    if (!own.length) return;
    const dated = own.filter(card => card.dataset.next).length;
    const link = document.createElement("a");
    link.href = "?topic=" + encodeURIComponent(option.value);
    link.dataset.topicTile = option.value;
    const name = document.createElement("strong");
    name.textContent = option.textContent;
    const info = document.createElement("span");
    info.textContent = own.length + (own.length === 1 ? " Kurs" : " Kurse") + (dated ? ", " + dated + " mit Termin" : "");
    link.append(name, info);
    link.addEventListener("click", event => { event.preventDefault(); topic.value = option.value; filter(); list.scrollIntoView({ block: "start" }); });
    overview.append(link);
  });
  const all = document.createElement("button");
  all.type = "button";
  all.className = "catalog-all";
  all.textContent = "Alle " + cards.length + " Kurse anzeigen";
  all.addEventListener("click", () => { showAll = true; filter(); });
  const back = document.createElement("button");
  back.type = "button";
  back.className = "catalog-back";
  back.textContent = "Zur Themenübersicht";
  back.addEventListener("click", () => { showAll = false; query.value = ""; format.value = ""; topic.value = ""; filter(); });
  list.before(overview, all, back);
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target && target.matches("[data-catalog-course]")) {
    topic.value = target.dataset.topic;
    target.querySelector("details").open = true;
  }
  function filter() {
    const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
    const active = showAll || terms.length > 0 || Boolean(format.value) || Boolean(topic.value);
    let count = 0;
    cards.forEach(card => {
      const matches = terms.every(term => normalize(card.dataset.title).includes(term));
      const matchesFormat = !format.value || card.dataset.formats.split(" ").includes(format.value);
      card.hidden = !active || !matches || !matchesFormat || Boolean(topic.value && card.dataset.topic !== topic.value);
      if (!card.hidden) count++;
    });
    list.classList.toggle("one-topic", Boolean(topic.value));
    overview.hidden = all.hidden = active;
    back.hidden = !active;
    if (!active) countLine.textContent = cards.length + " Kurse in " + overview.children.length + " Themen. Wählen Sie ein Thema oder suchen Sie nach einem Kurs.";
    else countLine.textContent = count ? (count === 1 ? "1 Kurs gefunden" : count + " Kurse gefunden") : "Keine passenden Termine gefunden. Ändern Sie die Auswahl oder fragen Sie uns nach Ihrem Wunschkurs.";
    const url = new URL(location.href);
    query.value.trim() ? url.searchParams.set("q", query.value.trim()) : url.searchParams.delete("q");
    format.value ? url.searchParams.set("format", format.value) : url.searchParams.delete("format");
    topic.value ? url.searchParams.set("topic", topic.value) : url.searchParams.delete("topic");
    history.replaceState(null, "", url);
  }
  query.form.addEventListener("submit", event => { event.preventDefault(); filter(); });
  query.addEventListener("input", filter);
  format.addEventListener("change", filter);
  topic.addEventListener("change", filter);
  filter();
  if (target && !target.hidden) target.scrollIntoView({ block: "start" });
})();
