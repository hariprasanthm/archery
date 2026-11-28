#!/usr/bin/env bash
# Start ArcheryVerse on macOS / Linux. First run installs and builds everything.
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ ! -d node_modules ] || [ ! -f client/dist/index.html ] || [ ! -f server/.env ]; then
  node scripts/setup.mjs
fi
echo
echo "Starting ArcheryVerse — open http://localhost:4000 (first start downloads a ~600 MB database engine, once)."
echo "Press Ctrl+C to stop."
echo
npm start
