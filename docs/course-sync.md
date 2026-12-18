# Official course updates

Scope: factual course titles, durations, languages and explicit schedule/price records from public New Horizons course detail pages. No source marketing paragraphs are copied. New titles enter one useful searchable catalogue, not hundreds of thin SEO pages. Existing detail pages are matched by unique exact normalized H1 or the reviewed title-to-page aliases in scripts/course-aliases.json. Never match solely by a course code: AI-3025 is an example with conflicting local content and is intentionally not linked. Unmatched/ambiguous titles remain in the catalogue with a source link and inquiry path. The official taxonomy feeds all 19 topic filters; unknown categories stop generation for review.

## Weekly workflow

1. Confirm today's date from the task context and robots.txt from the source. Do not crawl disallowed search/location/course query routes. The published German sitemap and public detail paths are used.
2. Supply an installed Playwright module through `PLAYWRIGHT_MODULE` if not on Node's module path. Scripts use the installed Chrome executable on Windows. No paid services.
3. Run `node scripts/collect-official-courses.cjs --date=YYYY-MM-DD`. This is read-only against the source and writes private `.qa` evidence. Same-day cache is reused. Review any errors before proceeding.
4. Run `node --test scripts/course-sync.test.cjs` and `node scripts/render-official-courses.cjs`. The renderer prepares `.qa/course-release.json` from committed HEAD, never the unrelated dirty working tree. It stops on source errors, too few courses or unknown date formats. Inspect coverage and any unexpected large inventory changes.
5. Validate every changed candidate's title, canonical, visible H1, JSON-LD, internal links, asset paths, sitemap membership, exact course/source pairing, money arithmetic and future dates. The owner confirmed on 2026-10-27 that HAM prices apply to their offers and participants can book these schedules. Use HAM records internally without publicly mentioning Hamburg. Virtual and Physical And Virtual become Online-Teilnahme; physical-only records become Durchfuehrungsort auf Anfrage. Never relabel a physical source venue as Munich, Nuremberg or Stuttgart. Do not imply guaranteed seats.
6. Serve the candidate files with all unchanged files from HEAD for desktop/mobile testing. Test search, delivery filter, expiry, missing prices, keyboard focus and inquiry links. Confirm the existing course data has not been replaced.
7. Apply only the generated delta to working copies, preserving prior edits. Stage only reviewed candidate contents and required new assets/scripts/docs, never `git add .`. Commit/push through the existing GitHub Pages workflow; wait for success and check HTTPS output. Do not publish `.qa` evidence or raw snapshots.
8. Report course count, exact matches, unresolved mappings, failures and published URLs. A fetched sitemap count is not a count of distinct courses. Do not claim global completeness if sources failed or other course inventories were not checked.

## Date and price policy

- Date-only starts expire at the beginning of the listed day in Europe/Berlin; this conservatively avoids advertising courses already starting that day. The weekly renderer removes them from HTML, and the client filter handles expiry between updates.
- Amounts are shown only when both net amount and explicitly labelled VAT exist in the same schedule card. Gross is their sum. Otherwise display `Preis auf Anfrage`.
- No old guessed prices, funding guarantees or invented availability. Source date and direct course link accompany the facts.
- Retain no more than six nearest schedule rows per course in static HTML for readability; the official course link provides further published options. The delivery filter includes a separate option for courses with dates on request.
- No email, signup or reservation is performed by the update.

## Search and AI summaries

After every applied course update run `node scripts/seo-course-enhance.cjs --date=YYYY-MM-DD`. It refreshes the short course summary, removes expired `CourseInstance` entries from JSON-LD, updates the homepage FAQ schema and sets `lastmod` for pages that really changed. The exam facts in `EXAMS` come from the linked Microsoft study guides and must be rechecked when an exam changes.

## Exam status

`EXAMS` and `RETIRED` in `scripts/seo-course-enhance.cjs` hold vendor facts checked on 2026-11-03. Recheck them about once a quarter against the linked vendor pages, because vendors retire and update exams without notice. Rerun the script after any change. The MS-102 note says the exam runs out on 30.11.2026 and stays as written, by owner decision on 2026-11-04.

## City pages

`scripts/seo-city-pages.cjs` holds the centre data and local funding facts for the München, Nürnberg and Stuttgart pages, checked on 2026-11-03 against the linked sources. The enhancer refreshes their dates. `scripts/course-copy-table.json` holds the corrected template sentences and is applied after every render. The Stuttgart centre belongs to a partner (confirmed by the owner on 2026-11-03), so it is never listed as a location of the Scheurer GmbH organisation. Recheck funding programmes about once a quarter, because rates and deadlines change. No further city pages: this keeps to the project rule against doorway pages.

## Exam included

Owner rule, 2026-11-04: the exam is included only when the course name says "inkl. Examen" or "mit Examen". All other courses exclude it. The enhancer writes this into the course pages. HAM prices remain the published prices, reconfirmed on the same date.

## Course approval

Owner statement, 2026-11-04: every course on the website is approved for the Bildungsgutschein. The enhancer writes this into the course pages. If a course without approval is ever added, this statement and the wording on the city pages, förderung.html and the homepage must change first.

## Contacts

Named by the owner on 2026-11-04. Funding for jobseekers: one contact per city, kept in `scripts/seo-city-pages.cjs`. QCG and company training: Max Dilewski for all cities.

## Index policy and course content

Decided 2026-11-17: Search Console showed 1 indexed page, and 214 of 243 course pages had under 20 % unique text. Only the course pages in `scripts/index-policy.json` stay indexable; all others get `noindex,follow` and leave the sitemap. `scripts/course-content.json` holds course-specific agendas, audience and prerequisites for those pages, written in our own words from the linked vendor outlines. Add a page to the policy only after it has such content.

Decided 2026-11-23: `noindexPages` in the same file lists non-course pages that stay reachable but out of the index and the sitemap (brand pages without own indexable courses, the search tool, the duplicate company page). The enhancer applies it on every run.

Owner rule, 2026-11-23: the site advertises only the own locations München, Nürnberg and Stuttgart. No wording such as "bundesweit" or "aus ganz Deutschland", no Germany-wide landing page.

## Exam facts and titles

Decided 2026-11-24: the indexable course pages show a "Prüfung und Kosten" block from `scripts/exam-facts.json`, rendered by `scripts/seo-exam-facts.cjs` in the enhancer. Every row comes from the linked vendor page; rows a source does not support stay out. Microsoft fees come from `https://learn.microsoft.com/en-us/credentials/exam-pricing.json` (Germany). Recheck about once a quarter and update `asOf`. MS-102 has no block (owner rule: only the end date). Indexable course titles carry "Schulung" within 60 characters; long names have overrides in `TITLE_OVERRIDES`.

## Course page corrections

Decided 2026-12-15: `scripts/seo-course-fixes.cjs` runs inside the enhancer and corrects the indexable course pages. Follow-up courses come from `scripts/related-courses.json`, because 129 of 144 links in the old block pointed to noindexed, mostly unrelated pages. A missing duration is filled in from the published dates when all have the same length, or without dates from `kursangebote.html`, and never against the Microsoft course page. It is not reset later; the test fails when new dates have another length, then correct the page by hand. Catalogue, city and topic cards take the duration from the course page. Run `node --test scripts/seo-course-fixes.test.cjs` after the enhancer. When a course enters or leaves `index-policy.json` or an exam is added to `RETIRED`, update `related-courses.json`; the test fails otherwise.

## Daily update, last-minute courses and webinars

Owner decision, 2026-12-18: dates, last-minute courses and webinars are updated every day and go live without a separate approval per change. This covers only what `scripts/daily-update.sh` produces. Design, texts, new pages and anything else still need the owner's yes.

`bash scripts/daily-update.sh YYYY-MM-DD` runs the weekly steps above in order, then `scripts/home-updates.cjs`, the enhancer twice and all tests, and commits locally. It stops without a commit when the work tree is not clean, a step fails, or more than 120 files change. After a commit: run `node C:\Users\Max\.claude\scripts\site-watch.mjs`, push with `git push origin HEAD:main` only when it reports ok, then check the deploy run and the live homepage. On any stop, do not repair and push unattended: tell the owner what stopped.

`scripts/home-updates.cjs` rewrites two homepage blocks. Last-minute list: the cards of the last-minute module on the newhorizons.de homepage, each only when the same start exists in today's collected records, filled up to six with the next start of the indexable courses. Webinar: the next upcoming entry of `scripts/own-webinars.json` (`{"webinars":[{"title","start":"2027-02-03T12:00:00+01:00","url","minutes","text","free":true}]}`, own webinars named by the owner), otherwise the next webinar on newhorizons.de/ueber-uns/events. Only title, date, time and the sign-up link are taken over; sign-up links must be on the hosts listed in the script. Without an upcoming webinar the old entry stays and hides itself after its start.
