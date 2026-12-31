#!/bin/bash
# Put the files the site needs in _site/, laid out as they are served.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir -p _site/late-data-explorer
cp index.html _site/
cp -R late-data-explorer/{index.html,page,src,data} _site/late-data-explorer/
