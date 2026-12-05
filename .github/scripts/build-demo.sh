#!/usr/bin/env bash
# The demo of this pack's own suite: a site of our own (demo/jekyll-demo-site.sh) made with a line of Jekyll on the
# official Ruby image by its digest (Ruby 3.4.13; DEMO_RUBY=4.0 picks Ruby 4.0.10), in an image of two stages (the build
# tools in the first only), served as static files by jekyll serve (no watching), capped at 256 MB, with no
# capabilities.
#   bash .github/scripts/build-demo.sh <line>     (4.4.1 or 4.3.4)
set -uo pipefail
LINE="${1:-4.4.1}"
case "${DEMO_RUBY:-3.4}" in
  3.4) RUBY='docker.io/library/ruby@sha256:b9ca1b2b1f19a50b4f496c5c3af813151dd03a19ee053c157c4ee569c1e581bb' ;;   # 3.4.13-slim
  4.0) RUBY='docker.io/library/ruby@sha256:5ac6b9f959a3356af5fc4f6a80a30106d99fd51785633f8a365be73cbe84e199' ;;   # 4.0.10-slim-bookworm
  *) echo "No Ruby ${DEMO_RUBY}: the demo has 3.4 and 4.0." ; exit 1 ;;
esac
case "${LINE}" in
  4.4.1) PORT=8781 ;;
  4.3.4) PORT=8782 ;;
  *) echo "No line ${LINE}: the demo has 4.4.1 and 4.3.4." ; exit 1 ;;
esac
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TAG="${LINE//./-}" ; NAME="jekyll-steps-${TAG}" ; IMAGE="jekyll-steps-${TAG}-ruby-${DEMO_RUBY:-3.4}"
docker rm -f "${NAME}" > /dev/null 2>&1
docker image inspect "${IMAGE}" > /dev/null 2>&1 || docker build -q -t "${IMAGE}" --build-arg JEKYLL_VERSION="${LINE}" \
  --build-arg RUBY_IMAGE="${RUBY}" "${ROOT}/demo" > /dev/null || { echo "The demo's image could not be built." ; exit 1 ; }
docker run -d --name "${NAME}" --memory 256m --memory-swap 256m --cap-drop ALL --security-opt no-new-privileges \
  -p "127.0.0.1:${PORT}:4000" -e SITE_URL="http://127.0.0.1:${PORT}" "${IMAGE}" > /dev/null || exit 1
for i in $(seq 1 120) ; do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/")" = 200 ] ; then
    echo "The demo of Jekyll ${LINE} (Ruby ${DEMO_RUBY:-3.4}) is up at http://127.0.0.1:${PORT}." ; exit 0
  fi
  sleep 1
done
echo "The demo of Jekyll ${LINE} did not answer." ; docker logs --tail 40 "${NAME}" 2>&1 ; exit 1
