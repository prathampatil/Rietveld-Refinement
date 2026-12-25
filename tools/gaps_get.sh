#!/bin/bash
# Downloads the CIF files that gaps.json asks for and that are not here yet.
cd "$(dirname "$0")/.."
python3 -c "
import json,os
for v in json.load(open('gaps.json')).values():
    i=v[0]['file']
    if not os.path.exists(f'cif/{i}.cif'):print(i)" | xargs -P 10 -I{} curl -sf --connect-timeout 8 -m 20 --retry 3 --retry-all-errors -o cif/{}.cif https://www.crystallography.net/cod/{}.cif
echo done
