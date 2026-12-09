// Each founder runs this ON THEIR OWN machine. Share ONLY the address. Never share the seed.
// Usage: npm run new-wallet
import { Wallet } from 'xrpl'
const w = Wallet.generate()
console.log('\nADDRESS (share this on the call):  ' + w.address)
console.log('SEED    (write down, NEVER share): ' + w.seed + '\n')
