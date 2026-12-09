#!/usr/bin/env bash
# Generates validator keys + configs for a 3-validator private network.
# Run once from the repo root: ./scripts/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env
set -a; . ./.env; set +a
: "${NETWORK_ID:?set NETWORK_ID in .env}"
IMAGE="${XRPLD_IMAGE:-rippleci/xrpld:latest}"

if [ -d keys/validator_1 ]; then
  echo "keys/ already exists. Refusing to overwrite validator keys." >&2
  echo "Delete keys/ and network/ yourself if you really want a brand-new chain." >&2
  exit 1
fi

pubkeys=()
for i in 1 2 3; do
  mkdir -p "keys/validator_$i" "network/validator_$i/config"
  echo "Generating keys for validator_$i ..."
  docker run --rm --platform linux/amd64 \
    -v "$PWD/keys/validator_$i:/keys" --entrypoint /bin/bash "$IMAGE" -c '
      VK=$(command -v validator-keys || find / -name validator-keys -type f 2>/dev/null | head -1)
      [ -n "$VK" ] || { echo "validator-keys tool not found in image" >&2; exit 1; }
      "$VK" create_keys --keyfile /keys/validator-keys.json >/dev/null &&
      "$VK" create_token --keyfile /keys/validator-keys.json > /keys/token.txt'
  pub=$(sed -n 's/.*"public_key"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "keys/validator_$i/validator-keys.json")
  [ -n "$pub" ] || { echo "Could not read public key for validator_$i" >&2; exit 1; }
  pubkeys+=("$pub")
  sed -n '/\[validator_token\]/,$p' "keys/validator_$i/token.txt" > "keys/validator_$i/token.block"
  [ -s "keys/validator_$i/token.block" ] || { echo "Could not read token for validator_$i" >&2; exit 1; }
done

for i in 1 2 3; do
  cfg="network/validator_$i/config/xrpld.cfg"
  sed "s/__NETWORK_ID__/$NETWORK_ID/" templates/xrpld.cfg.tmpl | sed '/__VALIDATOR_TOKEN__/,$d' > "$cfg"
  cat "keys/validator_$i/token.block" >> "$cfg"
  { echo "[validators]"; printf '%s\n' "${pubkeys[@]}"; } > "network/validator_$i/config/validators.txt"
done
chmod -R go-rwx keys 2>/dev/null || true

echo
echo "Done. Network ID $NETWORK_ID, validators:"
printf '  %s\n' "${pubkeys[@]}"
echo "Next: docker compose up -d   then   npm run status"
