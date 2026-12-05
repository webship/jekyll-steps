'use strict';

// The site as a whole: a crawl that every internal link answers (capped in pages and in time), no request outside its
// own address, and its not-found page for an address it does not have.

const crypto = require('crypto');
const { Then } = require('@cucumber/cucumber');
const h = require('./jekyll-support');

/**
 * Crawl the site from its home page and the current page, through its pages, its feed and its sitemap (when it has
 * them), and request
 * every internal link and asset they carry (a, link, script, img, source, iframe: href, src, srcset): each must answer
 * 200 (after redirects). Not followed, and counted in the report: links to another address (the outside-request step's
 * job), fragment-only links ("#top"), and mailto:, tel:, javascript: and data: links. The crawl reads at most
 * worldParameters.staticSite.crawl.maxPages pages (200) in at most .seconds (120): what is left when a cap is reached
 * is reported, not failed.
 *
 * Example #1: Then every internal link of the static site should answer 200, skipping off-site and fragment-only links
 * Example #2: And every internal link of the static site should answer 200, skipping off-site and fragment-only links
 * Example #3: Then every internal link of the static site should answer 200, skipping off-site and fragment-only links
 * Example #4: And every internal link of the static site should answer 200, skipping off-site and fragment-only links
 * Example #5: * every internal link of the static site should answer 200, skipping off-site and fragment-only links
 *
 */
Then(/^every internal link of the static site should answer 200, skipping off-site and fragment-only links$/, async function () {
  const s = h.settings(this);
  const own = new URL(h.base(this)).origin;
  const started = Date.now();
  const queue = [];
  const found = new Map(); // address -> the first page it was found on
  const skipped = { offSite: 0, fragment: 0, other: 0 };
  const linked = new Set(); // addresses a page, the feed or the sitemap links to (not only a seed of the crawl)
  const add = (raw, from, seed = false) => {
    const v = String(raw).trim();
    if (!v) return;
    if (v.startsWith('#')) { skipped.fragment += 1; return; }
    if (/^(mailto|tel|javascript|data|blob|about):/i.test(v)) { skipped.other += 1; return; }
    let u;
    try { u = new URL(v, from); } catch (e) { found.has(v) || found.set(v, from); queue.push(v); return; }
    if (u.origin !== own) { skipped.offSite += 1; return; }
    u.hash = '';
    if (!seed) linked.add(u.href);
    if (!found.has(u.href)) { found.set(u.href, from); queue.push(u.href); }
  };
  add(`${h.base(this)}/`, `${h.base(this)}/`, true);
  if (this.page && this.page.url().startsWith(own)) add(this.page.url(), this.page.url(), true);
  // The feed and the sitemap are seeds of the crawl when the site has them: one it does not have is no broken link.
  const optional = new Set();
  for (const p of [s.feed, s.sitemap]) { const u = new URL(h.at(this, p)); u.hash = ''; optional.add(u.href); add(u.href, `${h.base(this)}/`, true); }
  const broken = [];
  let pages = 0;
  let checked = 0;
  let capped = '';
  while (queue.length) {
    if (Date.now() - started > s.crawl.seconds * 1000) { capped = `the time cap (${s.crawl.seconds} s)`; break; }
    const url = queue.shift();
    let res;
    try {
      res = await (await h.requests(this)).get(url, { failOnStatusCode: false, timeout: h.WAIT.request, maxRedirects: 5 });
    } catch (e) {
      broken.push(`${h.pathOf(this, url)} (no answer: ${String(e.message).split('\n')[0]}), linked from ${h.pathOf(this, found.get(url))}`);
      continue;
    }
    checked += 1;
    if (res.status() === 404 && optional.has(url) && !linked.has(url)) { checked -= 1; continue; }
    if (res.status() !== 200) { broken.push(`${h.pathOf(this, url)} (${res.status()}), linked from ${h.pathOf(this, found.get(url))}`); continue; }
    const type = res.headers()['content-type'] || '';
    if (/html/.test(type)) {
      if (pages >= s.crawl.maxPages) { capped = `the page cap (${s.crawl.maxPages} pages)`; continue; }
      pages += 1;
      const html = await res.text();
      const baseHref = (html.match(/<base\s[^>]*href="([^"]*)"/i) || [])[1];
      for (const link of h.htmlLinks(html)) add(link, baseHref ? new URL(baseHref, url).href : res.url());
    } else if (/xml/.test(type)) {
      const xml = await res.text();
      for (const m of xml.matchAll(/<link\b[^>]*\bhref="([^"]*)"/g)) add(h.unescape(m[1]), res.url());
      for (const u of h.sitemapLocs(xml)) add(u, res.url());
    }
  }
  const left = queue.length;
  const report = `Crawled ${pages} page(s) and checked ${checked} address(es) in ${Math.round((Date.now() - started) / 1000)} s; not followed: ${skipped.offSite} off-site link(s), ${skipped.fragment} fragment-only link(s), ${skipped.other} mailto/tel/javascript/data link(s)${capped ? `; stopped at ${capped}, ${left} address(es) left unchecked` : ''}.`;
  if (typeof this.attach === 'function') await this.attach(report, 'text/plain');
  if (broken.length) {
    throw h.failure(this.page, `${broken.length} internal link(s) of the static site do not answer 200: ${broken.slice(0, 10).join('; ')}${broken.length > 10 ? `; and ${broken.length - 10} more` : ''}. ${report}`, {
      hint: 'A link to a post must follow the permalink of _config.yml ({% post_url %} or {{ post.url | relative_url }} build it), and a site served under a path needs baseurl set and relative_url on its links.',
    });
  }
});

/**
 * The pages the browser opened in this scenario sent no request outside the site's own address: no web font, script,
 * picture or tracker from another site (data:, blob: and about: aside).
 *
 * Example #1: Then the static site should make no outside requests
 * Example #2: And the static site should make no outside requests
 * Example #3: Then the static site should make no outside requests
 * Example #4: And the static site should make no outside requests
 * Example #5: * the static site should make no outside requests
 *
 */
Then(/^the static site should make no outside requests$/, async function () {
  const own = new URL(h.base(this)).origin;
  const outside = [...new Set((this.ssRequests || []).filter((u) => /^https?:/.test(u) && new URL(u).origin !== own).map((u) => { const x = new URL(u); return `${x.origin}${x.pathname}`; }))];
  if (outside.length) {
    throw h.failure(this.page, `The static site's pages asked ${outside.length} address(es) outside ${own}: ${outside.slice(0, 8).join(', ')}${outside.length > 8 ? ', …' : ''}.`, {
      hint: 'Serve the fonts, scripts and pictures from the site itself (assets/), or leave out the theme\'s web fonts and the analytics include (google_analytics in _config.yml).',
    });
  }
});

/**
 * An address the site does not have answers 404 with the site's own not-found page (404.html), whose heading or title
 * holds this text. The address is made up for the step.
 *
 * Example #1: Then a missing static site address should answer 404 with the page "Page not found"
 * Example #2: And a missing static site address should answer 404 with the page "Page not found"
 * Example #3: Then a missing static site address should answer 404 with the page "404"
 * Example #4: And a missing static site address should answer 404 with the page "Not found"
 * Example #5: * a missing static site address should answer 404 with the page "Page not found"
 *
 */
Then(/^a missing static site address should answer 404 with the page "([^"]+)"$/, async function (text) {
  const page = this.page;
  const path = `/webship-missing-${crypto.randomBytes(4).toString('hex')}/`;
  const res = await page.goto(h.at(this, path), { waitUntil: 'domcontentloaded' });
  const status = res ? res.status() : 0;
  // The browser logs the 404 of the page it was sent to: that one is this step's own, the scenario's errors keep the rest.
  const errs = this._jsErrors || [];
  for (let i = errs.length - 1; i >= 0; i -= 1) if (/status of 404/.test(errs[i].message || '') && String(errs[i].url || errs[i].message).includes(path)) errs.splice(i, 1);
  const heading = (await page.locator('h1').allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim();
  const title = await page.title();
  if (status !== 404) {
    throw h.failure(page, `The static site answered the missing address ${path} with ${status}, not 404.`, { hint: 'The server must answer 404 for an address the site does not have (jekyll serve and nginx do; a server that sends every address to index.html does not).' });
  }
  if (!heading.includes(text) && !title.includes(text)) {
    throw h.failure(page, `The static site answered ${path} with 404, but its page says "${heading || title}", not "${text}".`, { hint: 'Give the site a 404.html (permalink: /404.html) and point the server at it (nginx: error_page 404 /404.html; jekyll serve uses it).' });
  }
});
