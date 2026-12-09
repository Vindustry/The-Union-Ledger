// Prints the health of each validator. Usage: npm run status
import { Client } from 'xrpl'

for (const [name, url] of [['validator_1', 'ws://localhost:8001'], ['validator_2', 'ws://localhost:8002'], ['validator_3', 'ws://localhost:8003']]) {
  const c = new Client(url, { connectionTimeout: 5000 })
  try {
    await c.connect()
    const { info } = (await c.request({ command: 'server_info' })).result
    console.log(`${name}: state=${info.server_state} peers=${info.peers} network_id=${info.network_id} ` +
      `validated_ledger=${info.validated_ledger?.seq ?? 'none yet'} version=${info.build_version}`)
  } catch (e) {
    console.log(`${name}: unreachable (${e.message})`)
  } finally {
    if (c.isConnected()) await c.disconnect()
  }
}
console.log('\nHealthy = every validator shows state=proposing, peers=2 and a rising validated_ledger.')
