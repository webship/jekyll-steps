'use strict';

// The site's feed (jekyll-feed's Atom feed) and sitemap (jekyll-sitemap's), the address they carry (the url of
// _config.yml), and what a page tells search engines: its canonical address and its structured data
// (jekyll-seo-tag's).

const { Then } = require('@cucumber/cucumber');
const h = require('./jekyll-support');

/** The feed, read: its entries, or a failure that says why there are none. */
async function feed(world) {
  const s = h.settings(world);
  const res = await h.fetchText(world, h.at(world, s.feed), 'its feed');
  if (res.status !== 200 || !/<feed\b/.test(res.text)) {
    throw h.failure(world.page, `The static site has no Atom feed at ${s.feed} (it answers ${res.status}${res.status === 200 ? ' with no <feed>' : ''}).`, { hint: 'Add the jekyll-feed plugin (Gemfile and plugins: in _config.yml), or set worldParameters.staticSite.feed to the feed\'s path.' });
  }
  return res.text;
}

/** The sitemap, read: its addresses, or a failure that says why there are none. */
async function sitemap(world) {
  const s = h.settings(world);
  const res = await h.fetchText(world, h.at(world, s.sitemap), 'its sitemap');
  if (res.status !== 200 || !/<urlset\b/.test(res.text)) {
    throw h.failure(world.page, `The static site has no sitemap at ${s.sitemap} (it answers ${res.status}${res.status === 200 ? ' with no <urlset>' : ''}).`, { hint: 'Add the jekyll-sitemap plugin (Gemfile and plugins: in _config.yml), or set worldParameters.staticSite.sitemap to the sitemap\'s path.' });
  }
  return res.text;
}

/**
 * The feed holds exactly these posts, in this order (newest first).
 *
 * Example #1: Then the static site's feed should list the posts "The first gale", "The swifts leave", "A spring tide", "Curlews return" and "The first frost" in this order
 * Example #2: And the static site's feed should list the post "The first frost"
 * Example #3: Then the static site's feed should list the posts "Curlews return" and "The first frost" in this order
 * Example #4: And the static site's feed should list the posts "The first gale" and "The swifts leave"
 * Example #5: * the static site's feed should list the posts "A spring tide", "Curlews return" in this order
 *
 */
Then(/^the static site's feed should list the posts? ((?:"[^"]*"(?:, | and )?)+)(?: in this order)?$/, async function (list) {
  const wanted = h.titles(list);
  const entries = h.feedEntries(await feed(this)).map((e) => e.title);
  if (JSON.stringify(entries) !== JSON.stringify(wanted)) {
    throw h.failure(this.page, `The static site's feed lists ${entries.length ? entries.map((t) => `"${t}"`).join(', ') : 'no post'}, not ${wanted.map((t) => `"${t}"`).join(', ')}.`, {
      hint: 'The feed holds the latest published posts, newest first (jekyll-feed: 10 by default, feed.posts_limit in _config.yml).',
    });
  }
});

/**
 * The sitemap lists (or does not list) an address of the site.
 *
 * Example #1: Then the static site's sitemap should list the address "/about/"
 * Example #2: And the static site's sitemap should list the address "/2026/01/14/the-first-frost/"
 * Example #3: Then the static site's sitemap should not list the address "/404.html"
 * Example #4: And the static site's sitemap should not list the address "/2026/11/05/a-note-kept-back/"
 * Example #5: * the static site's sitemap should list the address "/"
 *
 */
Then(/^the static site's sitemap should( not)? list the address "(\/[^"]*)"$/, async function (not, path) {
  const locs = h.sitemapLocs(await sitemap(this)).map((u) => h.pathOf(this, u));
  const listed = locs.includes(path);
  if (listed === Boolean(not)) {
    throw h.failure(this.page, `The static site's sitemap ${listed ? 'lists' : 'does not list'} the address ${path} (it lists ${locs.length} address(es)).`, {
      hint: not ? 'Leave a page out of the sitemap with sitemap: false in its front matter; an unpublished post must not be built at all.' : 'jekyll-sitemap lists every page and post that is built, but those with sitemap: false and files it does not treat as pages.',
    });
  }
});

/**
 * Every address the feed and the sitemap carry is on the site's own address (the launch URL): the url of _config.yml
 * matches where the site is served. A site built with another url sends its readers and search engines elsewhere.
 *
 * Example #1: Then the static site's feed and sitemap should use the site's own address
 * Example #2: And the static site's feed and sitemap should use the site's own address
 * Example #3: Then the static site's feed and sitemap should use the site's own address
 * Example #4: And the static site's feed and sitemap should use the site's own address
 * Example #5: * the static site's feed and sitemap should use the site's own address
 *
 */
Then(/^the static site's feed and sitemap should use the site's own address$/, async function () {
  const own = new URL(h.base(this)).origin;
  const xml = await feed(this);
  const feedUrls = [
    ...[...xml.matchAll(/<link\b[^>]*\bhref="([^"]*)"/g)].map((m) => h.unescape(m[1])),
    ...h.feedEntries(xml).map((e) => e.id).filter((id) => /^https?:/.test(id)),
  ];
  const mapUrls = h.sitemapLocs(await sitemap(this));
  const elsewhere = [...new Set([...feedUrls, ...mapUrls].filter((u) => /^https?:/.test(u) && new URL(u).origin !== own).map((u) => new URL(u).origin))];
  if (elsewhere.length) {
    throw h.failure(this.page, `The static site's feed and sitemap carry the address ${elsewhere.join(', ')}, not its own (${own}).`, {
      hint: 'Set url in _config.yml (or a second config file: jekyll build --config _config.yml,_config.local.yml) to the address the site is served at, and build it again. jekyll serve in development puts its own address there.',
    });
  }
});

/**
 * The current page names itself as its canonical address (<link rel="canonical">, jekyll-seo-tag's), on the site's own
 * address: "/index.html" and "/" count as one.
 *
 * Example #1: Then the static site page should have its own canonical address
 * Example #2: And the static site page should have its own canonical address
 * Example #3: Then the static site page should have its own canonical address
 * Example #4: And the static site page should have its own canonical address
 * Example #5: * the static site page should have its own canonical address
 *
 */
Then(/^the static site page should have its own canonical address$/, async function () {
  const page = this.page;
  const link = page.locator('link[rel="canonical"]');
  if (!(await link.count())) {
    throw h.failure(page, 'The static site page has no canonical address (<link rel="canonical">).', { hint: 'Add the jekyll-seo-tag plugin and {% seo %} in the head of the layout (minima has it).' });
  }
  const norm = (u) => { const x = new URL(u, page.url()); return `${x.origin}${x.pathname.replace(/\/index\.html$/, '/')}`; };
  const href = await link.first().getAttribute('href');
  if (norm(href) !== norm(page.url())) {
    throw h.failure(page, `The static site page names ${href} as its canonical address, not ${norm(page.url())}.`, {
      hint: new URL(href, page.url()).origin !== new URL(page.url()).origin ? 'The url of _config.yml is not the address the site is served at: build it again with the right url.' : 'A page\'s canonical_url in its front matter overrides its own; check the permalink.',
    });
  }
});

/**
 * The current page carries structured data (JSON-LD, jekyll-seo-tag's) of this type.
 *
 * Example #1: Then the static site post should carry structured data of type "BlogPosting"
 * Example #2: And the static site page should carry structured data of type "WebPage"
 * Example #3: Then the static site page should carry structured data of type "WebSite"
 * Example #4: And the static site post should carry structured data of type "BlogPosting"
 * Example #5: * the static site page should carry structured data of type "WebPage"
 *
 */
Then(/^the static site (?:page|post) should carry structured data of type "([^"]+)"$/, async function (type) {
  const page = this.page;
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = [];
  for (const b of blocks) {
    let data;
    try { data = JSON.parse(b); } catch (e) { throw h.failure(page, `The static site page carries structured data that is not JSON: ${e.message}`, { hint: 'Check the JSON-LD of the layout (jekyll-seo-tag writes valid JSON).' }); }
    for (const item of [].concat(data['@graph'] || data)) types.push(...[].concat(item['@type'] || []));
  }
  if (!types.includes(type)) {
    throw h.failure(page, `The static site page carries structured data of ${types.length ? `the type(s) ${types.join(', ')}` : 'no type'}, not ${type}.`, {
      hint: 'jekyll-seo-tag writes BlogPosting for a post, WebSite for the home page and the about page, and WebPage for the other pages ({% seo %} in the layout\'s head).',
    });
  }
});
