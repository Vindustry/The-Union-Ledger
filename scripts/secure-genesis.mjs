// ONE-TIME: moves the native supply out of the publicly known genesis account
// into a fresh treasury wallet, then permanently disables the genesis account.
// Usage: npm run secure-genesis
import { Client, Wallet, dropsToXrp } from 'xrpl'
import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { WS_URL, TREASURY_FILE } from './common.mjs'

const GENESIS_SEED = 'snoPBrXtMeMyMHUVTgbuqAfg1SUTb' // hardcoded in every xrpld genesis ledger, public knowledge
const BLACK_HOLE = 'rrrrrrrrrrrrrrrrrrrrBZbvji'      // ACCOUNT_ONE: nobody holds its key

if (existsSync(TREASURY_FILE)) {
  console.error(`${TREASURY_FILE} already exists. Genesis looks secured already; refusing to run again.`)
  process.exit(1)
}

const client = new Client(WS_URL)
await client.connect()
const genesis = Wallet.fromSeed(GENESIS_SEED)

const { info } = (await client.request({ command: 'server_info' })).result
if (!info.network_id || info.network_id <= 2) {
  console.error(`Server reports network_id=${info.network_id}. This must be YOUR chain, not a public XRPL network. Aborting.`)
  process.exit(1)
}
const acct = (await client.request({ command: 'account_info', account: genesis.address, ledger_index: 'validated' })).result.account_data
if ((acct.Flags & 0x00100000) !== 0) {
  console.error('Genesis master key is already disabled, but no treasury file was found. Nothing to do.')
  process.exit(1)
}

const reserveDrops = BigInt(Math.ceil((info.validated_ledger?.reserve_base_xrp ?? 200) * 1e6))
const keep = reserveDrops + 10_000_000n // reserve + 10 units for the two closing fees
const amount = BigInt(acct.Balance) - keep
if (amount <= 0n) { console.error('Genesis balance too low.'); process.exit(1) }

// Save the treasury key BEFORE moving anything.
const treasury = Wallet.generate()
mkdirSync(dirname(TREASURY_FILE), { recursive: true })
writeFileSync(TREASURY_FILE, JSON.stringify({ address: treasury.address, seed: treasury.seed, network_id: info.network_id }, null, 2), { mode: 0o600 })
console.log(`Treasury ${treasury.address} (seed saved to ${TREASURY_FILE})`)

const send = async (tx, label) => {
  const r = await client.submitAndWait(tx, { wallet: genesis })
  const code = r.result.meta.TransactionResult
  console.log(`${label}: ${code}`)
  if (code !== 'tesSUCCESS') { console.error('Stopping. Genesis account is still usable; fix the cause and investigate before retrying.'); process.exit(1) }
}

await send({ TransactionType: 'Payment', Account: genesis.address, Destination: treasury.address, Amount: amount.toString() }, `Move ${dropsToXrp(amount.toString())} units to treasury`)

const tBal = (await client.request({ command: 'account_info', account: treasury.address, ledger_index: 'validated' })).result.account_data.Balance
if (BigInt(tBal) < amount) { console.error('Treasury balance check failed; NOT disabling genesis.'); process.exit(1) }

await send({ TransactionType: 'SetRegularKey', Account: genesis.address, RegularKey: BLACK_HOLE }, 'Point genesis regular key at black hole')
await send({ TransactionType: 'AccountSet', Account: genesis.address, SetFlag: 4 }, 'Disable genesis master key')

console.log('\nGenesis secured. Back up keys/treasury.json offline now: it controls the entire supply.')
await client.disconnect()
