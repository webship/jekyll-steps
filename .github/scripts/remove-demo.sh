#!/usr/bin/env bash
# Remove the demo of a line (its container; with --image, its images too, by name):
#   bash .github/scripts/remove-demo.sh <line> [--image]
set -uo pipefail
LINE="${1:-4.4.1}"
case "${LINE}" in 4.4.1|4.3.4) ;; *) echo "No line ${LINE}: the demo has 4.4.1 and 4.3.4." ; exit 1 ;; esac
TAG="${LINE//./-}" ; NAME="jekyll-steps-${TAG}"
docker rm -f "${NAME}" > /dev/null 2>&1
if [ "${2:-}" = --image ] ; then
  for r in 3.4 4.0 ; do docker image inspect "${NAME}-ruby-${r}" > /dev/null 2>&1 && docker rmi "${NAME}-ruby-${r}" > /dev/null ; done
fi
echo "The demo of Jekyll ${LINE} is removed."
