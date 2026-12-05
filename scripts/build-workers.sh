#!/usr/bin/env bash
set -euo pipefail
export NEXT_TELEMETRY_DISABLED=1
npm ci --no-audit --no-fund
npm run build
./node_modules/.bin/next export
rm -f out/CNAME
