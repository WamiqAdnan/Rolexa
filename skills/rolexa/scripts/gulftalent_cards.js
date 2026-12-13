// Run on any logged-out gulftalent.com page (e.g. https://www.gulftalent.com/).
// Reads GulfTalent's own search API (the call its search page makes), newest first, for one country and
// the job categories the user chose, and returns { pages, stop, kept, tsv } with TSV lines:
//   id \t title \t company \t location \t posted \t url
// { blocked: true, status } = a non-200 or non-JSON answer: blocked page rule, stop GulfTalent for this run.
// { error, categories } = a CATEGORIES name GulfTalent doesn't have; categories lists the valid names.
// Set the four constants from the GulfTalent block that `rolexa.py plan` prints.
//
// Results come in two blocks, each newest first: jobs posted on GulfTalent (Easy Apply), then jobs it copies
// from employer career sites (is_aggregator 1). So paging stops only once an aggregator row is older than the
// window. posted_date_ts is a day stamp, so 'posted' is the youngest the job can be ("N hours ago", 24 h taken
// off) and registry.py filter makes the final cut against the last run.
(async () => {
  const HOURS = 72;
  const COUNTRY = '10111111000000';             // GulfTalent country id (rolexa.py COUNTRIES)
  const CATEGORIES = ['IT - Software & Web Development', 'IT - Network Administration']; // GulfTalent "Job Role" names
  const CITIES = [];                            // empty = whole country
  const LIMIT = 100, MAX_PAGES = 6;
  const now = Date.now() / 1000, cutoff = now - (HOURS + 24) * 3600;
  const clean = s => (s || '').replace(/[\t\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const wait = (a, b) => new Promise(r => setTimeout(r, (a + Math.random() * (b - a)) * 1000));
  const api = async params => {
    const r = await fetch('/api/jobs/search?' + new URLSearchParams(params));
    try { return { status: r.status, j: r.ok ? await r.json() : null }; } catch (e) { return { status: r.status, j: null }; }
  };
  // Category names -> ids, from the same filter list GulfTalent's search page loads.
  const f = await api({ 'config[filters]': 'ENABLED', 'config[isDynamicSearchV2]': 'true', 'config[results]': 'NONE',
    'filters[fetch_all]': 'true', include_scraped: '1', version: '2' });
  const items = f.j?.filters?.category?.items;
  if (!Array.isArray(items)) return { blocked: true, status: f.status, page: 0 };
  const ids = [];
  for (const name of CATEGORIES) {
    const hit = items.find(x => [x.label?.long, x.label?.short].some(l => norm(l) === norm(name)));
    if (!hit) return { error: `unknown GulfTalent category: ${name}`, categories: items.map(x => x.label?.long) };
    ids.push(hit.id);
  }
  const wanted = CITIES.map(norm).filter(Boolean);
  const q = { 'config[filters]': 'DISABLED', 'config[isDynamicSearchV2]': 'true', 'filters[country][0]': COUNTRY,
    include_scraped: '1', limit: String(LIMIT), search_order: 'd', version: '2' };
  ids.forEach((c, i) => { q[`filters[category][${i}]`] = String(c); });
  const out = [], seen = new Set();
  let pages = 0, stop = 'page cap';
  for (let off = 0; pages < MAX_PAGES; off += LIMIT) {
    await wait(7, 15); // same gap as between two results pages on Bayt / Naukri Gulf (SITES.md "Pace and jitter")
    const { status, j } = await api({ ...q, offset: String(off) });
    pages++;
    const d = j?.results?.data;
    if (!Array.isArray(d)) return { blocked: true, status, page: pages };
    for (const x of d) {
      if (x.posted_date_ts < cutoff || seen.has(x.id)) continue;
      seen.add(x.id);
      // City filter: keep a job in a wanted city, or one whose location names no city ("UAE", remote).
      const loc = clean(x.location);
      if (wanted.length && loc.includes(',') && !wanted.some(c => norm(loc).includes(c))) continue;
      const hrs = Math.max(0, Math.floor((now - x.posted_date_ts) / 3600) - 24);
      const day = new Date(x.posted_date_ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const how = x.has_external_application ? 'employer site' : 'GT Easy Apply';
      out.push(['gt:' + x.id, clean(x.title), clean(x.company_name), loc + (x.is_remote ? ' · Remote' : ''),
        `${hrs} hours ago (${day}) · ${how}`, 'https://www.gulftalent.com' + x.link].join('\t'));
    }
    const last = d[d.length - 1];
    if (d.length < LIMIT) { stop = 'end of results'; break; }
    if (last.is_aggregator && last.posted_date_ts < cutoff) { stop = 'past window'; break; }
  }
  return { pages, stop, kept: out.length, tsv: out.join('\n') };
})()
