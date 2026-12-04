'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions (only a hook that notes every request the page sends, and one that
// closes what a scenario opened). It holds what the steps share, and what a project can require for steps of its own:
// the settings (worldParameters.staticSite), the site's address, the pages read outside the browser's page (a feed, a
// sitemap, the pages of a listing), and the markup the steps read, which a site whose theme is not minima sets.
//
// A static site has no users and no secrets: nothing here signs in, and nothing a step prints needs masking.

const { Before, After } = require('@cucumber/cucumber');
// Playwright as webship-js has it (the pack adds no copy of its own).
const { request: playwrightRequest } = require(require.resolve('playwright', { paths: [require.resolve('webship-js/package.json')] }));
const webship = require('webship-js/tests/step-definitions/webship');

const failure = (page, message, options) => webship.failure(page, message, options);
const friendly = (options) => webship.friendly(options);

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
const WAIT = { element: 15000, request: 15000 };

// The markup the steps read, as minima (Jekyll's default theme) and a paginated home page draw it. A site of another
// theme sets its own in worldParameters.staticSite.selectors.
const SELECTORS = {
  // A post's link in a listing.
  postLink: '.post-list a.post-link',
  // The pager of a paginated listing, and its links: rel="next" to older posts, rel="prev" to newer ones.
  pager: 'nav.pager, .pagination, .pager',
  older: 'a[rel="next"]',
  newer: 'a[rel="prev"]',
  // A post's own date: jekyll-seo-tag's meta first, the theme's <time> after.
  postDate: 'meta[property="article:published_time"], article time[datetime], time[datetime]',
};

/**
 * The settings of the pack, `worldParameters.staticSite` in cucumber.js: the feed's and the sitemap's paths, the
 * crawl's caps, the markup the steps read.
 */
function settings(world) {
  const own = (world.parameters && world.parameters.staticSite) || {};
  const crawl = own.crawl || {};
  return {
    feed: own.feed || '/feed.xml',
    sitemap: own.sitemap || '/sitemap.xml',
    crawl: { maxPages: Number(crawl.maxPages) || 200, seconds: Number(crawl.seconds) || 120 },
    selectors: { ...SELECTORS, ...(own.selectors || {}) },
  };
}

/** The site's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const url = (world.parameters && world.parameters.launchUrl) || world.launchUrl || '';
  if (!url) throw friendly({ message: 'No launch URL is set, so the static site has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  return String(url).replace(/\/+$/, '');
}

/** An address of the site: a path ("/about/") joined to its address, or a whole address as it is. */
function at(world, path) {
  return /^https?:\/\//.test(path) ? path : `${base(world)}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** The path of an address, without the site's own address: "http://127.0.0.1:8781/about/" -> "/about/". */
function pathOf(world, url) {
  const u = new URL(url, `${base(world)}/`);
  return u.origin === new URL(base(world)).origin ? `${u.pathname}${u.search}` : u.href;
}

/** The pack's own request context, for what is read outside the page: a feed, a sitemap, the crawl. */
async function requests(world) {
  if (!world.ssRequest) world.ssRequest = await playwrightRequest.newContext({ ignoreHTTPSErrors: true });
  return world.ssRequest;
}

/** A page of the site read outside the browser: { status, type, text }. A failure to answer says where. */
async function fetchText(world, url, what) {
  let res;
  try {
    res = await (await requests(world)).get(url, { failOnStatusCode: false, timeout: WAIT.request, maxRedirects: 5 });
  } catch (e) {
    throw failure(world.page, `The static site did not answer at ${pathOf(world, url)} (${what}): ${String(e.message).split('\n')[0]}`, { hint: 'Check that the site is up at the launch URL.' });
  }
  return { status: res.status(), type: res.headers()['content-type'] || '', text: await res.text() };
}

/** The entries of an Atom feed (jekyll-feed's): [{ title, link, id }], in the feed's order. */
function feedEntries(xml) {
  const entries = [];
  for (const m of String(xml).matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)) {
    const body = m[1];
    const title = ((body.match(/<title\b[^>]*>([\s\S]*?)<\/title>/) || [])[1] || '').trim();
    const link = (body.match(/<link\b[^>]*\bhref="([^"]*)"/) || [])[1] || '';
    const id = ((body.match(/<id\b[^>]*>([\s\S]*?)<\/id>/) || [])[1] || '').trim();
    entries.push({ title: unescape(title.replace(/^<!\[CDATA\[|\]\]>$/g, '')), link: unescape(link), id: unescape(id) });
  }
  return entries;
}

/** The addresses of a sitemap (<loc>), in its order. */
function sitemapLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => unescape(m[1]));
}

/** XML's and HTML's five entities and numeric references, undone. */
function unescape(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** A list of titles of a step: "A", "B" and "C" -> ['A', 'B', 'C']. */
function titles(text) {
  return [...String(text).matchAll(/"([^"]*)"/g)].map((m) => m[1]);
}

/** The titles of the posts the current page lists, in its order. */
async function listedTitles(world, page) {
  const s = settings(world).selectors;
  return (await page.locator(s.postLink).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
}

/**
 * Every page of the listing, from the home page along its pager's older-posts links (in a page of its own, so the
 * scenario's page stays where it is): [{ path, titles }]. Stops at the crawl's cap of pages.
 */
async function walkListing(world) {
  const s = settings(world);
  const page = await world.page.context().newPage();
  const pages = [];
  try {
    let url = `${base(world)}/`;
    const seen = new Set();
    while (url && !seen.has(url) && pages.length < s.crawl.maxPages) {
      seen.add(url);
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      pages.push({ path: pathOf(world, page.url()), titles: await listedTitles(world, page) });
      const next = page.locator(`:is(${s.selectors.pager}) ${s.selectors.older}`).first();
      url = (await next.count()) ? new URL(await next.getAttribute('href'), page.url()).href : null;
    }
  } finally {
    await page.close().catch(() => {});
  }
  return pages;
}

/** The links and assets of an HTML page: the href and src of a, link, script, img, source, iframe (srcset's first). */
function htmlLinks(html) {
  const out = [];
  for (const m of String(html).matchAll(/<(a|link|script|img|source|iframe|area)\b[^>]*>/gi)) {
    const tag = m[0];
    for (const attr of ['href', 'src']) {
      const v = (tag.match(new RegExp(`\\s${attr}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')) || []);
      const value = v[2] ?? v[3] ?? v[4];
      if (value !== undefined) out.push(unescape(value));
    }
    const set = (tag.match(/\ssrcset\s*=\s*"([^"]*)"/i) || [])[1];
    if (set) for (const part of set.split(',')) { const u = part.trim().split(/\s+/)[0]; if (u) out.push(unescape(u)); }
  }
  return out;
}

// The requests the page sends (for the check that it sends none outside the site's address).
Before(function () {
  this.ssRequests = [];
  this.ssRequest = null;
  const page = this.page;
  if (page) page.on('request', (r) => { this.ssRequests.push(r.url()); });
});

// The pack's request context, closed.
After(async function () {
  if (this.ssRequest) await this.ssRequest.dispose().catch(() => {});
  this.ssRequest = null;
});

module.exports = {
  WAIT, SELECTORS, settings, base, at, pathOf, requests, fetchText, feedEntries, sitemapLocs, unescape, titles,
  listedTitles, walkListing, htmlLinks, failure, friendly,
};
