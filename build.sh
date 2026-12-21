#!/bin/sh
# Assemble the atlas under dist/exonym/, the path it is served at (localmeridian.net/exonym).
# The data is out/ if you have built it, else the release pinned in data/VERSION.
set -e
[ -f out/manifest.json ] || node tools/get-data.mjs
rm -rf dist
mkdir -p dist/exonym/lib
cp atlas/index.html atlas/*.js atlas/*.css atlas/*.svg atlas/*.jpg dist/exonym/
cp -R atlas/map atlas/fonts dist/exonym/
cp lib/*.js dist/exonym/lib/
cp -R out dist/exonym/data
cp atlas/_headers dist/
