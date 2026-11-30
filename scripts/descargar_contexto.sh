#!/usr/bin/env bash
set -euo pipefail
destino=${1:?Indicar directorio de insumos}
mkdir -p "$destino"
consulta=$(dirname "$0")/contexto_osm.ql
servidor=${OVERPASS_URL:-https://overpass-api.de/api/interpreter}
curl -fLsS --retry 2 --max-time 150 -G --data-urlencode "data@$consulta" "$servidor" -o "$destino/osm.json"
for tesela in S32W066 S33W066; do
    curl -fLsS --retry 2 --max-time 120 \
        "https://s3.amazonaws.com/elevation-tiles-prod/skadi/${tesela:0:3}/$tesela.hgt.gz" \
        -o "$destino/$tesela.hgt.gz"
done
