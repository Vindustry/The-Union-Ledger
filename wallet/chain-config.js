// Drop-in network settings for any xrpl.js wallet (yours included).
// Your chain speaks the exact XRPL protocol, so an existing wallet needs only these changes:
//
//  1. Connect to YOUR node instead of testnet/mainnet:   new xrpl.Client(CHAIN.wsUrl)
//  2. Every transaction must carry NetworkID. client.autofill() / submitAndWait()
//     add it automatically; if the wallet builds transactions by hand, add
//     NetworkID: CHAIN.networkId before signing.
//  3. Remove client.fundWallet() calls. That hits Ripple's testnet faucet, which
//     doesn't know your chain. Fund new addresses with:  npm run fund -- <address>
//  4. Rename the "XRP" label and swap explorer links (testnet.xrpl.org won't show your chain).
//
// Addresses, seeds, signing, trust lines, tokens, escrow, NFTs, DEX: unchanged.
export const CHAIN = {
  name: 'The Phoenix Ledger (local dev)',
  wsUrl: 'ws://localhost:8001',
  networkId: 77001,          // must match NETWORK_ID in .env
  nativeSymbol: 'XRP',       // display label only; change when you rename the asset
}
