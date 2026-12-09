// GENESIS CEREMONY: splits the whole native supply equally between the given
// addresses, then permanently disables the publicly known genesis account.
// Run ONCE, on a screen share, instead of secure-genesis.
// Usage: npm run distribute -- rAddr1 rAddr2 rAddr3 rAddr4
import { Client, Wallet, dropsToXrp, isValidClassicAddress } from 'xrpl'
import { WS_URL } from './common.mjs'

const GENESIS_SEED = 'snoPBrXtMeMyMHUVTgbuqAfg1SUTb' // hardcoded in every xrpld genesis ledger, public knowledge
const BLACK_HOLE = 'rrrrrrrrrrrrrrrrrrrrBZbvji'

const dests = process.argv.slice(2)
if (dests.length < 2 || new Set(dests).size !== dests.length || !dests.every(isValidClassicAddress)) {
  console.error('Usage: npm run distribute -- <address1> <address2> ... (2 or more different, valid addresses)')
  process.exit(1)
}
const client = new Client(WS_URL)
await client.connect()
const genesis = Wallet.fromSeed(GENESIS_SEED)
if (dests.includes(genesis.address)) { console.error('The genesis address cannot be a recipient.'); process.exit(1) }

const { info } = (await client.request({ command: 'server_info' })).result
if (!info.network_id || info.network_id <= 2) { console.error(`network_id=${info.network_id}: this is not your chain. Aborting.`); process.exit(1) }
const acct = (await client.request({ command: 'account_info', account: genesis.address, ledger_index: 'validated' })).result.account_data
if ((acct.Flags & 0x00100000) !== 0) { console.error('Genesis is already disabled. Nothing to distribute.'); process.exit(1) }

const reserve = BigInt(Math.ceil((info.validated_ledger?.reserve_base_xrp ?? 200) * 1e6))
const keep = reserve + 10_000_000n
const share = (BigInt(acct.Balance) - keep) / BigInt(dests.length)
if (share <= reserve) { console.error('Genesis balance too low to split.'); process.exit(1) }
console.log(`Network ${info.network_id}. Genesis holds ${dropsToXrp(acct.Balance)}. Each of ${dests.length} wallets gets ${dropsToXrp(share.toString())}.`)

const send = async (tx, label) => {
  const r = await client.submitAndWait(tx, { wallet: genesis })
  const code = r.result.meta.TransactionResult
  console.log(`${label}: ${code}  ${r.result.hash}`)
  if (code !== 'tesSUCCESS') { console.error('Stopping. Genesis is still usable; investigate before retrying.'); process.exit(1) }
}
for (const d of dests) await send({ TransactionType: 'Payment', Account: genesis.address, Destination: d, Amount: share.toString() }, `Pay ${d}`)
for (const d of dests) {
  const b = (await client.request({ command: 'account_info', account: d, ledger_index: 'validated' })).result.account_data.Balance
  console.log(`  ${d}: ${dropsToXrp(b)}`)
  if (BigInt(b) < share) { console.error('Balance check failed; NOT disabling genesis.'); process.exit(1) }
}
await send({ TransactionType: 'SetRegularKey', Account: genesis.address, RegularKey: BLACK_HOLE }, 'Point genesis regular key at black hole')
await send({ TransactionType: 'AccountSet', Account: genesis.address, SetFlag: 4 }, 'Disable genesis master key')
console.log('\nDone. Supply is split and the genesis account can never sign again.')
await client.disconnect()
