#!/usr/bin/env bash
set -euo pipefail

system_profiler SPAirPortDataType 2>/dev/null |
  awk '/Current Network Information:/ {found=1; next}
       found && /Other Local Wi-Fi Networks:/ {exit}
       found && /(PHY Mode|Channel|Transmit Rate|Signal \/ Noise|Security):/ {sub(/^ +/, ""); print}'
