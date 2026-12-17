#!/usr/bin/env bash
# One-time setup for the proteinmax_nsl_creator skill (macOS / Linux).
# Installs the Node packages (ag-psd, canvas) next to the scripts and the Python packages (Pillow, numpy).
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "ΛΕΙΠΕΙ: Node.js 18+ (https://nodejs.org ή brew install node)"; exit 1; }
command -v python3 >/dev/null || { echo "ΛΕΙΠΕΙ: Python 3.9+"; exit 1; }
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 18 ] || { echo "Χρειάζεται Node.js 18+ (βρέθηκε $(node -v))"; exit 1; }

if [ ! -d node_modules/ag-psd ] || [ ! -d node_modules/canvas ]; then
  echo "Εγκατάσταση Node πακέτων (ag-psd, canvas)..."
  npm install --no-audit --no-fund --loglevel=error
fi
node -e "require('canvas'); require('ag-psd'); console.log('Node: OK')"

if ! python3 -c "import PIL, numpy" 2>/dev/null; then
  echo "Εγκατάσταση Python πακέτων (Pillow, numpy)..."
  python3 -m pip install --user -q -r requirements.txt || python3 -m pip install -q -r requirements.txt
fi
python3 -c "import PIL, numpy; from PIL import features; assert features.check('webp'), 'Pillow χωρίς WebP'; print('Python: OK')"
echo "Έτοιμο."
