#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if grep -rnE '(^|[^:"])//|/\*' Sources Tests scripts/*.swift; then
  echo "No comments in Swift code. Let names and structure explain it."
  exit 1
fi
