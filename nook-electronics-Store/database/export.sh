#!/usr/bin/env bash
# Regenerates js/data.js (the file the website reads) from nook.db.
# Run it any time you change data in the database:
#   bash export.sh                       (nook.db in this folder)
#   bash export.sh --db ~/path/nook.db   (database kept somewhere else)
#   bash export.sh --include-drafts      (also show unpublished products locally)
#
# This now calls export_data.py, which understands both the original schema
# and the newer one with SKUs, brands, extra images and published/draft status.
set -euo pipefail
cd "$(dirname "$0")"
exec python3 export_data.py "$@"
