#!/bin/sh
# Imports the example workflows, switches each one on, then starts n8n.
# Runs on every start, so edits to ./n8n/workflows land after a restart (same ids overwrite).
set -e

n8n import:workflow --separate --input=/workflows
for file in /workflows/*.json; do
  n8n publish:workflow --id="$(node -p "require('$file').id")"
done
exec n8n start
