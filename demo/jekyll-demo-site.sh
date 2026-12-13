#!/usr/bin/env bash
# The demo site, made at build time (nothing of it ships): `jekyll new` with its default theme (minima), then our own
# made-up posts and pages, pagination and a sitemap, and the site built. Run in the official Ruby image, in an empty
# folder.   bash jekyll-demo-site.sh <jekyll version> [<site folder name>]
#
# The posts it makes, for the steps' cases: five published posts (2026), a draft (_drafts/), a post dated in the future
# (2099) and a post with `published: false`: the last three must never be served by a site built without --drafts,
# --future and --unpublished. SITE_URL is the address the site is served at (http://127.0.0.1:4000 by default).
set -euo pipefail
JEKYLL_VERSION="$1" ; SITE="${2:-site}"

gem list -i jekyll -v "${JEKYLL_VERSION}" > /dev/null || gem install jekyll -v "${JEKYLL_VERSION}" --no-document
jekyll "_${JEKYLL_VERSION}_" new "${SITE}" --skip-bundle > /dev/null
cd "${SITE}"

# The gems the site uses: csv and base64 (Ruby 3.4 no longer bundles them, and Jekyll 4.3 needs both), bigdecimal (Ruby
# 3.4 no longer bundles it, and Liquid 4 needs it on both lines), the sitemap and pagination.
cat >> Gemfile <<'GEMS'

# Added by jekyll-demo-site.sh: csv and base64 (no longer bundled with Ruby 3.4, needed by Jekyll 4.3), bigdecimal (no
# longer bundled with Ruby 3.4, needed by Liquid 4), and the site's plugins.
gem "csv"
gem "base64"
gem "bigdecimal"
group :jekyll_plugins do
  gem "jekyll-sitemap"
  gem "jekyll-paginate"
end
GEMS

cat > _config.yml <<'CONFIG'
# The demo site of jekyll-steps (jekyll-demo-site.sh): made-up text of ours.
title: Webship Field Notes
email: notes@example.com
description: >-
  Short notes from a made-up field station: tides, birds and the weather, written for testing a static site.
baseurl: ""
url: "SITE_URL_HERE"
author: Webship Field Station
theme: minima
plugins:
  - jekyll-feed
  - jekyll-seo-tag
  - jekyll-sitemap
  - jekyll-paginate
paginate: 3
paginate_path: "/page:num/"
permalink: /:year/:month/:day/:title/
# The posts' times in one timezone wherever the site is built (a container takes its host's otherwise).
timezone: Etc/UTC
# Only the about page in the header (the paginated copies of the home page would each add a "Home" link).
header_pages:
  - about.markdown
# minima 2.5's stylesheets use Sass features that Dart Sass now warns about on every build: quiet, so a build (or a
# watch in a screen) shows what matters.
sass:
  quiet_deps: true
  silence_deprecations:
    - import
# No social links, so the theme draws none.
minima:
  social_links: {}
exclude:
  - Gemfile
  - Gemfile.lock
CONFIG

# The address the site is served at (its feed, sitemap and canonical addresses carry it): SITE_URL, or jekyll's own.
sed -i "s|SITE_URL_HERE|${SITE_URL:-http://127.0.0.1:4000}|" _config.yml

rm -f _posts/*.markdown _posts/*.md index.markdown 404.html
# The home page: three posts a page and a pager (minima 2.5's own home layout lists every post and ignores the paginator).
cat > index.html <<'HOME'
---
layout: default
title: Notes
---
<div class="home">
  <h1 class="page-heading">Notes</h1>
  <ul class="post-list">
    {%- for post in paginator.posts %}
    <li>
      <span class="post-meta">{{ post.date | date: "%b %-d, %Y" }}</span>
      <h3><a class="post-link" href="{{ post.url | relative_url }}">{{ post.title | escape }}</a></h3>
    </li>
    {%- endfor %}
  </ul>
  <nav class="pager" aria-label="Pages of notes">
    {%- if paginator.previous_page %}
    <a class="pager-previous" rel="prev" href="{{ paginator.previous_page_path | relative_url }}">Newer notes</a>
    {%- endif %}
    <span class="pager-current">Page {{ paginator.page }} of {{ paginator.total_pages }}</span>
    {%- if paginator.next_page %}
    <a class="pager-next" rel="next" href="{{ paginator.next_page_path | relative_url }}">Older notes</a>
    {%- endif %}
  </nav>
  <p class="rss-subscribe">Subscribe <a href="{{ "/feed.xml" | relative_url }}">via RSS</a></p>
</div>
HOME

# The not-found page, with a title of its own.
cat > 404.html <<'NOTFOUND'
---
layout: default
title: Page not found
permalink: /404.html
sitemap: false
---
<div class="post">
  <h1 class="post-title">Page not found</h1>
  <p>There is no note at this address. Go back to <a href="{{ "/" | relative_url }}">the notes</a>.</p>
</div>
NOTFOUND

# Two check pages for the assertions that must fail, linked from nowhere and left out of the sitemap: one links to an
# address the site does not have, one asks for a picture at another address (a closed port of this machine: the
# request never leaves it).
mkdir -p checks
printf '%s\n' '---' 'layout: page' 'title: A broken link' 'permalink: /checks/broken-link/' 'sitemap: false' '---' '' \
  'This page links to [a note that does not exist](/2026/02/30/no-such-note/).' > checks/broken-link.md
printf '%s\n' '---' 'layout: page' 'title: An outside picture' 'permalink: /checks/outside-request/' 'sitemap: false' '---' '' \
  '<img src="http://127.0.0.2:9/webship-outside.png" alt="A picture from another address" width="16" height="16">' > checks/outside-request.md

# A small icon of our own at /favicon.ico (a blue disc, 16 x 16), so a browser's icon request does not end in a 404.
ruby -e '
  n = 16; px = ""; (0...n).each { |y| (0...n).each { |x| d = Math.hypot(x - 7.5, y - 7.5); px << (d <= 7 ? [0xC8, 0x6B, 0x1F, 0xFF] : [0, 0, 0, 0]).pack("C4") } }
  bmp = [40, n, n * 2, 1, 32, 0, px.bytesize + n * 4, 0, 0, 0, 0].pack("Vl<l<vvVVl<l<VV") + px + ("\0" * n * 4)
  File.binwrite("favicon.ico", [0, 1, 1].pack("vvv") + [n, n, 0, 0, 1, 32, bmp.bytesize, 22].pack("CCCCvvVV") + bmp)'

post() { # <date> <slug> <title> <text> [<front matter line>]
  printf '%s\n' '---' 'layout: post' "title: \"$3\"" "date: $1 09:00:00 +0000" ${5:+"$5"} '---' '' "$4" > "_posts/$1-$2.md"
}
post 2026-01-14 the-first-frost "The first frost" "The meadow was white at seven; by nine only the shade along the wall kept it."
post 2026-03-02 curlews-return "Curlews return" "Three curlews over the salt marsh at noon, calling all the way to the river mouth."
post 2026-05-19 spring-tide "A spring tide" "The tide reached the second post of the jetty, the highest since the autumn."
post 2026-08-07 swifts-leave "The swifts leave" "No swifts over the station tonight; the last ones were seen two days ago."
post 2026-10-23 first-gale "The first gale" "Forty knots from the south-west; the anemometer cup held, the gate did not."
post 2026-11-05 a-note-kept-back "A note kept back" "This note is not to be published." "published: false"
post 2099-01-01 a-note-from-the-future "A note from the future" "This note is dated in the future, and a site built without --future leaves it out."
mkdir -p _drafts
printf '%s\n' '---' 'layout: post' 'title: "A draft about the heron"' '---' '' "A grey heron, every morning at the same pool. To be finished." > _drafts/a-draft-about-the-heron.md

cat > about.markdown <<'ABOUT'
---
layout: page
title: About
permalink: /about/
description: What the field station is, and who writes its notes.
---

The Webship Field Station is made up: a small house above a salt marsh, a weather mast and a notebook. These notes are
written to test a static site, one page at a time.

See [the first frost](/2026/01/14/the-first-frost/) or [all the notes](/).
ABOUT

# The gems stay with the site (the official Ruby image points BUNDLE_APP_CONFIG elsewhere, so an env var, not a
# config), unless the gems are the system's (BUNDLE_PATH__SYSTEM: the Webship Workspace's plugin installs them into its
# image). The gems already installed are enough when the image has them all: then nothing is fetched, and the lock
# names this platform only (resolving for every platform from rubygems.org took 186 to 518 MB, past a 512 MB cap).
[ -n "${BUNDLE_PATH__SYSTEM:-}" ] || export BUNDLE_PATH="${BUNDLE_PATH:-vendor/bundle}"
bundle install --local --quiet 2> /dev/null || bundle install --prefer-local --quiet
bundle exec jekyll build --quiet
echo "The demo site ${SITE}: Jekyll $(bundle exec jekyll -v | awk '{print $2}') on Ruby $(ruby -e 'print RUBY_VERSION'), $(find _site -name '*.html' | wc -l) pages."
