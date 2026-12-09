// Your chain has no public faucet. This sends native units from the treasury.
// Usage: npm run fund -- <address> [amount, default 1000]
import { Client, Wallet, xrpToDrops, isValidClassicAddress } from 'xrpl'
import { readFileSync, existsSync } from 'node:fs'
import { WS_URL, TREASURY_FILE } from './common.mjs'

const [dest, amt = '1000'] = process.argv.slice(2)
if (!dest || !isValidClassicAddress(dest)) { console.error('Usage: npm run fund -- <r-address> [amount]'); process.exit(1) }
if (!existsSync(TREASURY_FILE)) { console.error('No treasury yet. Run: npm run secure-genesis'); process.exit(1) }

const treasury = Wallet.fromSeed(JSON.parse(readFileSync(TREASURY_FILE, 'utf8')).seed)
const client = new Client(WS_URL)
await client.connect()
const r = await client.submitAndWait({ TransactionType: 'Payment', Account: treasury.address, Destination: dest, Amount: xrpToDrops(amt) }, { wallet: treasury })
console.log(`${r.result.meta.TransactionResult}  ${amt} -> ${dest}  hash ${r.result.hash}`)
await client.disconnect()
