'use strict';

// What the site publishes and what it must leave out: a post that is published (at its address, in the listing, in
// the feed), and a draft, a post dated in the future or a post with published: false that is nowhere (not at its
// address, not in any page of the listing, not in the feed, not in the sitemap).

const { Then } = require('@cucumber/cucumber');
const h = require('./jekyll-support');

/** Where a post of this title (and, if given, this address) shows: { address, listing, feed, sitemap }. */
async function whereIs(world, title, path) {
  const s = h.settings(world);
  const found = { address: null, listing: [], feed: false, sitemap: false };
  if (path) found.address = (await h.fetchText(world, h.at(world, path), 'the post\'s address')).status;
  for (const p of await h.walkListing(world)) if (p.titles.includes(title)) found.listing.push(p.path);
  const feed = await h.fetchText(world, h.at(world, s.feed), 'its feed');
  if (feed.status === 200) found.feed = h.feedEntries(feed.text).some((e) => e.title === title || (path && h.pathOf(world, e.link) === path));
  if (path) {
    const map = await h.fetchText(world, h.at(world, s.sitemap), 'its sitemap');
    if (map.status === 200) found.sitemap = h.sitemapLocs(map.text).some((u) => h.pathOf(world, u) === path);
  }
  return found;
}

/**
 * A draft (_drafts/), a post dated in the future, or a post with published: false is nowhere on the site: not in any
 * page of the listing, not in the feed, and (with its address) not answering there (404) and not in the sitemap.
 *
 * Example #1: Then the static site should not publish the post "A note kept back"
 * Example #2: And the static site should not publish the draft "A draft about the heron"
 * Example #3: Then the static site should not publish the future post "A note from the future" at "/2099/01/01/a-note-from-the-future/"
 * Example #4: And the static site should not publish the post "A note kept back" at "/2026/11/05/a-note-kept-back/"
 * Example #5: * the static site should not publish the draft "A draft about the heron" at "/2026/12/01/a-draft-about-the-heron/"
 *
 */
Then(/^the static site should not publish the (post|draft|future post) "([^"]+)"(?: at "(\/[^"]*)")?$/, async function (kind, title, path) {
  const found = await whereIs(this, title, path);
  const shows = [
    ...(path && found.address !== 404 ? [`its address ${path} answers ${found.address}`] : []),
    ...(found.listing.length ? [`the listing lists it (${found.listing.join(', ')})`] : []),
    ...(found.feed ? ['the feed holds it'] : []),
    ...(found.sitemap ? ['the sitemap lists its address'] : []),
  ];
  if (shows.length) {
    const flag = { draft: '--drafts', 'future post': '--future', post: '--unpublished' }[kind];
    throw h.failure(this.page, `The static site publishes the ${kind} "${title}": ${shows.join('; ')}.`, {
      hint: `A ${kind} stays out of a build without ${flag}${kind === 'future post' ? ' (or future: true in _config.yml)' : kind === 'post' ? ' (it carries published: false)' : ''}: build the site again without it.`,
    });
  }
});

/**
 * A post is published: its address answers 200, a page of the listing lists it and the feed holds it.
 *
 * Example #1: Then the static site should publish the post "The first frost" at "/2026/01/14/the-first-frost/"
 * Example #2: And the static site should publish the post "Curlews return" at "/2026/03/02/curlews-return/"
 * Example #3: Then the static site should publish the post "A spring tide" at "/2026/05/19/spring-tide/"
 * Example #4: And the static site should publish the post "The swifts leave" at "/2026/08/07/swifts-leave/"
 * Example #5: * the static site should publish the post "The first gale" at "/2026/10/23/first-gale/"
 *
 */
Then(/^the static site should publish the post "([^"]+)" at "(\/[^"]*)"$/, async function (title, path) {
  const found = await whereIs(this, title, path);
  const missing = [
    ...(found.address !== 200 ? [`its address ${path} answers ${found.address}`] : []),
    ...(!found.listing.length ? ['no page of the listing lists it'] : []),
    ...(!found.feed ? ['the feed does not hold it'] : []),
  ];
  if (missing.length) {
    throw h.failure(this.page, `The static site does not publish the post "${title}": ${missing.join('; ')}.`, {
      hint: 'Check its front matter (title, date, published) and the permalink setting of _config.yml; the feed holds the latest posts only (jekyll-feed: 10 by default).',
    });
  }
});
