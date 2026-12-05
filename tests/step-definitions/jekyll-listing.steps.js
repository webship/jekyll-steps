'use strict';

// The site's listing of posts: the posts a page lists and their order, its pager (older and newer posts, page n of m),
// the number of posts the whole listing holds, a post opened from the listing and its date.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./jekyll-support');

/**
 * The current page lists exactly these posts, in this order (newest first, as Jekyll sorts them): the titles of its
 * post links (worldParameters.staticSite.selectors.postLink; minima's by default).
 *
 * Example #1: Then the static site should list the posts "The first gale", "The swifts leave" and "A spring tide" in this order
 * Example #2: And the static site should list the posts "Curlews return" and "The first frost" in this order
 * Example #3: Then the static site should list the post "The first frost"
 * Example #4: And the static site should list the posts "A spring tide", "Curlews return" in this order
 * Example #5: * the static site should list the posts "The swifts leave" and "A spring tide"
 *
 */
Then(/^the static site should list the posts? ((?:"[^"]*"(?:, | and )?)+)(?: in this order)?$/, async function (list) {
  const page = this.page;
  const wanted = h.titles(list);
  const s = h.settings(this).selectors;
  await page.locator(s.postLink).first().waitFor({ state: 'attached', timeout: h.WAIT.element }).catch(() => {});
  const listed = await h.listedTitles(this, page);
  if (JSON.stringify(listed) !== JSON.stringify(wanted)) {
    throw h.failure(page, `The static site lists ${listed.length ? listed.map((t) => `"${t}"`).join(', ') : 'no post'} on this page, not ${wanted.map((t) => `"${t}"`).join(', ')}.`, {
      hint: listed.length
        ? 'Jekyll lists posts newest first; a post dated in the future, a draft or an unpublished post is left out of a build without --future, --drafts or --unpublished, and a paginated listing holds paginate posts a page.'
        : `No post link matched "${s.postLink}" here: set worldParameters.staticSite.selectors.postLink to the theme's own.`,
    });
  }
});

/**
 * Follow the pager to the next page of older posts (its rel="next" link) or back to newer ones (rel="prev"), and wait
 * for that page.
 *
 * Example #1: When I follow the static site's pager to older posts
 * Example #2: And I follow the static site's pager to newer posts
 * Example #3: When we follow the static site's pager to older posts
 * Example #4: And we follow the static site's pager to newer posts
 * Example #5: * I follow the static site's pager to older posts
 *
 */
When(/^(?:I|we) follow the static site's pager to (older|newer) posts$/, async function (which) {
  const page = this.page;
  const s = h.settings(this).selectors;
  const link = page.locator(`:is(${s.pager}) ${which === 'older' ? s.older : s.newer}`).first();
  try {
    await link.waitFor({ state: 'visible', timeout: h.WAIT.element });
  } catch (e) {
    throw h.failure(page, `The static site's pager has no link to ${which} posts on this page.`, {
      hint: which === 'older'
        ? 'This is the last page of the listing, or its pager draws no rel="next" link (set worldParameters.staticSite.selectors.pager and .older).'
        : 'This is the first page of the listing, or its pager draws no rel="prev" link (set worldParameters.staticSite.selectors.pager and .newer).',
    });
  }
  const from = page.url();
  await Promise.all([page.waitForURL((u) => u.href !== from, { timeout: h.WAIT.element }), link.click()]);
  await page.waitForLoadState('domcontentloaded');
});

/**
 * The pager says which page of the listing this is: "Page 2 of 2", "2 / 2" or "2 of 2" in its text.
 *
 * Example #1: Then the static site's pager should say page 1 of 2
 * Example #2: And the static site's pager should say page 2 of 2
 * Example #3: Then the static site's pager should say page 3 of 7
 * Example #4: And the static site's pager should say page 1 of 1
 * Example #5: * the static site's pager should say page 2 of 3
 *
 */
Then(/^the static site's pager should say page (\d+) of (\d+)$/, async function (n, of) {
  const page = this.page;
  const s = h.settings(this).selectors;
  const pager = page.locator(s.pager).first();
  if (!(await pager.count())) {
    throw h.failure(page, 'The static site draws no pager on this page.', { hint: `Nothing matched "${s.pager}": the listing is not paginated (paginate in _config.yml, the jekyll-paginate plugin, an index.html that loops over paginator.posts), or the theme draws its pager otherwise (worldParameters.staticSite.selectors.pager).` });
  }
  const text = (await pager.innerText()).replace(/\s+/g, ' ').trim();
  const m = text.match(/(\d+)\s*(?:of|\/)\s*(\d+)/i);
  if (!m || Number(m[1]) !== Number(n) || Number(m[2]) !== Number(of)) {
    throw h.failure(page, `The static site's pager says "${text}", not page ${n} of ${of}.`, { hint: 'The number of pages is the number of published posts divided by paginate (_config.yml), rounded up.' });
  }
});

/**
 * The whole listing, from the home page along its pager, lists this many posts (each page read in a page of its own;
 * the scenario's page stays where it is).
 *
 * Example #1: Then the static site should list 5 posts in all
 * Example #2: And the static site should list 1 post in all
 * Example #3: Then the static site should list 12 posts in all
 * Example #4: And the static site should list 3 posts in all
 * Example #5: * the static site should list 0 posts in all
 *
 */
Then(/^the static site should list (\d+) posts? in all$/, async function (count) {
  const pages = await h.walkListing(this);
  const all = pages.flatMap((p) => p.titles);
  if (all.length !== Number(count)) {
    throw h.failure(this.page, `The static site lists ${all.length} post(s) in all, on ${pages.length} page(s) (${pages.map((p) => `${p.path}: ${p.titles.length}`).join(', ')}), not ${count}.`, {
      hint: 'Drafts, posts dated in the future and posts with published: false are left out of a build without --drafts, --future and --unpublished.',
    });
  }
});

/**
 * Open a post from the listing on the current page, by its title, and wait for its page.
 *
 * Example #1: When I open the static site post "The first frost"
 * Example #2: And I open the static site post "Curlews return"
 * Example #3: When we open the static site post "A spring tide"
 * Example #4: And we open the static site post "The first gale"
 * Example #5: * I open the static site post "The swifts leave"
 *
 */
When(/^(?:I|we) open the static site post "([^"]+)"$/, async function (title) {
  const page = this.page;
  const s = h.settings(this).selectors;
  const link = page.locator(s.postLink).filter({ hasText: title });
  const exact = [];
  for (let i = 0; i < await link.count(); i += 1) {
    if ((await link.nth(i).innerText()).replace(/\s+/g, ' ').trim() === title) exact.push(link.nth(i));
  }
  if (!exact.length) {
    const listed = await h.listedTitles(this, page);
    throw h.failure(page, `The static site lists no post "${title}" on this page (it lists ${listed.length ? listed.map((t) => `"${t}"`).join(', ') : 'none'}).`, { hint: 'Follow the pager to the page that lists it, or check that the post is published.' });
  }
  const from = page.url();
  await Promise.all([page.waitForURL((u) => u.href !== from, { timeout: h.WAIT.element }), exact[0].click()]);
  await page.waitForLoadState('domcontentloaded');
});

/**
 * The post on the current page is dated this day: its published time (jekyll-seo-tag's article:published_time, or the
 * theme's <time datetime>), the date of its front matter or of its file name.
 *
 * Example #1: Then the static site post should be dated "2026-01-14"
 * Example #2: And the static site post should be dated "2026-03-02"
 * Example #3: Then the static site post should be dated "2026-10-23"
 * Example #4: And the static site post should be dated "2026-05-19"
 * Example #5: * the static site post should be dated "2026-08-07"
 *
 */
Then(/^the static site post should be dated "(\d{4}-\d{2}-\d{2})"$/, async function (day) {
  const page = this.page;
  const s = h.settings(this).selectors;
  const el = page.locator(s.postDate).first();
  if (!(await el.count())) {
    throw h.failure(page, 'The static site page carries no date of a post.', { hint: `Nothing matched "${s.postDate}": this is not a post's page (its layout: post), or the theme dates it otherwise (worldParameters.staticSite.selectors.postDate).` });
  }
  const value = (await el.getAttribute('content')) || (await el.getAttribute('datetime')) || '';
  if (value.slice(0, 10) !== day) {
    throw h.failure(page, `The static site post is dated "${value}", not ${day}.`, { hint: 'A post\'s date is its front matter\'s date, else the date of its file name (YYYY-MM-DD-title.md), in the site\'s timezone (_config.yml).' });
  }
});
