#!/usr/bin/env bash
# Download the official blank forms used to make the sample files. All are US government forms.
set -euo pipefail
out=data/blank_forms
mkdir -p "$out"
get() { curl -fsSL --retry 3 -o "$out/$1" "$2"; }
get w4.pdf https://www.irs.gov/pub/irs-pdf/fw4.pdf
get w9.pdf https://www.irs.gov/pub/irs-pdf/fw9.pdf
get cms40b.pdf https://www.cms.gov/medicare/cms-forms/cms-forms/downloads/cms40b-e.pdf
get cms10106.pdf https://www.cms.gov/medicare/cms-forms/cms-forms/downloads/cms10106.pdf
(cd "$out" && sha256sum *.pdf > SHA256SUMS)
