# The demo of this pack's own suite, in two stages on the official Ruby image by its digest: the build stage has the
# build tools the gems need (eventmachine and http_parser.rb compile) and makes the site (demo/jekyll-demo-site.sh,
# nothing of it ships in the package); the served stage has the site and its compiled gems, and no build tools.
ARG RUBY_IMAGE
FROM ${RUBY_IMAGE} AS build
ARG JEKYLL_VERSION
RUN apt-get update && apt-get install -y --no-install-recommends build-essential && rm -rf /var/lib/apt/lists/*
ENV BUNDLE_PATH=/srv/site/vendor/bundle BUNDLE_JOBS=1 MAKEFLAGS=-j1
WORKDIR /srv
COPY jekyll-demo-site.sh /usr/local/bin/jekyll-demo-site.sh
RUN bash /usr/local/bin/jekyll-demo-site.sh "${JEKYLL_VERSION}" site && rm -rf /srv/site/_site /srv/site/.jekyll-cache

FROM ${RUBY_IMAGE}
ENV BUNDLE_PATH=/srv/site/vendor/bundle JEKYLL_ENV=production
COPY --from=build /srv/site /srv/site
WORKDIR /srv/site
# The site is built at start for the address it is served at (SITE_URL), then served as static files (no watching).
CMD ["sh", "-c", "printf 'url: \"%s\"\\n' \"${SITE_URL:-http://127.0.0.1:4000}\" > /tmp/_config.url.yml && exec bundle exec jekyll serve --host 0.0.0.0 --port 4000 --no-watch --config _config.yml,/tmp/_config.url.yml"]
