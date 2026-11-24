#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 <reference-folder> <received-folder>" >&2
  exit 64
fi

reference=$1
received=$2
status=0

digest() { shasum -a 256 "$1" | cut -d' ' -f1; }
size() { stat -f %z "$1"; }

printf '%-40s %-10s %s\n' FILE RESULT DETAIL
for original in "$reference"/*; do
  [[ -f $original ]] || continue
  name=$(basename "$original")
  copy="$received/$name"
  if [[ ! -f $copy ]]; then
    stem=${name%.*}
    others=$(find "$received" -maxdepth 1 -type f -name "$stem.*" -exec basename {} \; | tr '\n' ' ')
    printf '%-40s %-10s %s\n' "$name" MISSING "${others:+converted to $others}"
    status=1
  elif [[ $(digest "$original") == $(digest "$copy") ]]; then
    printf '%-40s %-10s %s bytes\n' "$name" IDENTICAL "$(size "$original")"
  else
    printf '%-40s %-10s %s -> %s bytes\n' "$name" CHANGED "$(size "$original")" "$(size "$copy")"
    status=1
  fi
done
exit $status
