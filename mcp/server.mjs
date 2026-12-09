// Read-only MCP server so Claude (or any MCP client) can inspect your chain.
// It holds no keys and cannot move funds. Run: npm run mcp  (stdio transport)
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { Client } from 'xrpl'
import { WS_URL } from '../scripts/common.mjs'

const client = new Client(WS_URL, { connectionTimeout: 5000 })
const ask = async (req) => {
  try {
    if (!client.isConnected()) await client.connect()
    const { result } = await client.request(req)
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
  } catch (e) {
    return { isError: true, content: [{ type: 'text', text: `Chain request failed (${WS_URL}): ${e.message}` }] }
  }
}

const server = new McpServer({ name: 'phoenix-ledger', version: '0.1.0' })
server.tool('chain_server_info', 'Node health: state, peers, network ID, validated ledger, version.', {}, () => ask({ command: 'server_info' }))
server.tool('chain_account_info', 'Balance, sequence and flags of an account.', { address: z.string() },
  ({ address }) => ask({ command: 'account_info', account: address, ledger_index: 'validated' }))
server.tool('chain_account_tx', 'Recent transactions of an account.', { address: z.string(), limit: z.number().int().min(1).max(50).default(10) },
  ({ address, limit }) => ask({ command: 'account_tx', account: address, limit }))
server.tool('chain_ledger', 'A ledger header by index, or the latest validated one.', { ledger_index: z.number().int().optional() },
  ({ ledger_index }) => ask({ command: 'ledger', ledger_index: ledger_index ?? 'validated' }))
server.tool('chain_tx', 'Look up a transaction by hash.', { hash: z.string() }, ({ hash }) => ask({ command: 'tx', transaction: hash }))
server.tool('chain_amendments', 'Which protocol amendments are enabled or being voted on.', {}, () => ask({ command: 'feature' }))

await server.connect(new StdioServerTransport())
