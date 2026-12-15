#!/usr/bin/env bash
# Checks that an API answers over HTTPS and allows its frontend origin.
# Usage: scripts/smoke-test.sh roots https://roots-api.example
#        scripts/smoke-test.sh flow  https://flow-api.example
set -uo pipefail
WHICH="${1:?roots or flow}"
URL="${2:?API base URL}"
case "$WHICH" in
  roots) NAME="Liwa Roots API"; ORIGIN="${ROOTS_CORS_ORIGINS:-https://tatweer.pagik.eu}" ;;
  flow) NAME="LiwaFlow API"; ORIGIN="${FLOW_CORS_ORIGINS:-https://liwa-system.pagik.eu}" ;;
  *) echo "Unknown service: $WHICH" >&2; exit 2 ;;
esac
ORIGIN="${ORIGIN%%,*}"

code=000
for _ in $(seq 1 18); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL/health")
  [ "$code" = 200 ] && break
  sleep 5
done
if [ "$code" != 200 ]; then echo "✗ $NAME health: HTTP $code ($URL/health)"; exit 1; fi
echo "✓ $NAME health: $(curl -s --max-time 10 "$URL/health")"

# CORS preflight, as a browser on the frontend origin would send it.
allow=$(curl -s -o /dev/null -D - --max-time 10 -X OPTIONS -H "Origin: $ORIGIN" -H "Access-Control-Request-Method: GET" "$URL/api/me" | tr -d '\r' | awk -F': ' 'tolower($1)=="access-control-allow-origin"{print $2}')
if [ "$allow" = "$ORIGIN" ]; then echo "✓ $NAME CORS allows $ORIGIN"; else echo "✗ $NAME CORS for $ORIGIN: '${allow:-none}'"; exit 1; fi
