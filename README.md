# The Phoenix Ledger: starter kit

Runs your own 3-validator network on the official `xrpld` software: same protocol,
consensus and transaction types as the XRP Ledger, but a separate ledger with its
own network ID, validators and supply.

**Status:** the scripts were syntax-checked and the config generation and MCP server
were tested, but the network itself has not been booted yet (no Docker where this
was built). Expect to debug the first run.

## Requirements

- Docker Desktop (running)
- Node.js 20+
- Apple Silicon works; the Linux image runs under emulation, so it is slower.

## First run

```bash
npm install
cp .env.example .env        # set your own NETWORK_ID (> 1024), keep it forever
./scripts/setup.sh          # generates validator keys + configs
docker compose up -d        # starts 3 validators
npm run status              # wait until all show state=proposing, peers=2
npm run secure-genesis      # ONE TIME: moves supply to your treasury, kills genesis key
npm run fund -- rYourWalletAddress 1000
```

If `npm run status` never shows a validated ledger, check `docker logs validator_1`.

## What's in here

| Path | Purpose |
|---|---|
| `scripts/setup.sh` | Creates validator keys, `xrpld.cfg` and `validators.txt` per node |
| `templates/xrpld.cfg.tmpl` | Node config, based on the official private-network tutorial plus `[network_id]` |
| `docker-compose.yml` | The 3 validators. Public WebSocket ports: 8001, 8002, 8003 |
| `scripts/status.mjs` | Health check of all validators |
| `scripts/secure-genesis.mjs` | Moves the 100B supply off the public genesis key, then black-holes genesis |
| `scripts/fund.mjs` | Faucet replacement: pays from the treasury |
| `wallet/chain-config.js` | The 4 changes an existing xrpl.js wallet needs to use this chain |
| `mcp/server.mjs` | Read-only MCP server (6 tools) so Claude can inspect the chain |

## Secrets (never commit, back up offline)

- `keys/validator_N/validator-keys.json`: validator master keys
- `keys/treasury.json`: controls the entire native supply after `secure-genesis`
- `network/*/config/xrpld.cfg`: contains validator tokens

`.gitignore` already excludes `keys/`, `network/` and `.env`.

## Connect Claude to the chain (optional)

Add to an MCP client config (Claude Desktop / Claude Code), with your real path:

```json
{ "mcpServers": { "phoenix-ledger": { "command": "node", "args": ["/ABSOLUTE/PATH/phoenix-ledger/mcp/server.mjs"] } } }
```

## Known gaps before this is more than a dev network

- All validators on one machine with one owner. Production needs 4-5+ on separate Linux servers.
- Amendments (AMM, MPTs, etc.) may need to be voted in on a fresh network; see the
  commented `[amendment_majority_time]` block in the template and `chain_amendments`.
- No explorer, no public RPC node, no published validator list (UNL) yet.
- Native asset is still labelled XRP in the server software; renaming means forking the source.
- `fund.mjs` reads the treasury seed from disk. Fine for local dev, not for production.

## Founder ceremony (equal split instead of a single treasury)

1. Each founder runs `npm run new-wallet` on their own machine and shares only the address.
2. On a screen share, with the network healthy, run once:
   `npm run distribute -- rAddr1 rAddr2 rAddr3 rAddr4`
3. It pays each address an equal share, prints every transaction hash and balance,
   then permanently disables the genesis account. Use this INSTEAD of `secure-genesis`.

Not yet tested against a live network.
