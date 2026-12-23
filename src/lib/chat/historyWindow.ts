import type OpenAI from 'openai'

export interface ChatHistoryRow {
  role: string
  content: string
  tool_calls_json?: unknown
  tool_call_id?: string | null
}

export const FULL_TURNS = 8
export const TOOL_RESULT_MAX_CHARS = 1500
export const WINDOW_CHAR_BUDGET = 24000

type Msg = OpenAI.Chat.ChatCompletionMessageParam

const CARD_BLOCK_REGEX = /```card:[a-z]+\s*\n[\s\S]*?```/g

export function stripCardBlocks(text: string): string {
  return text.replace(CARD_BLOCK_REGEX, '[kartu ditampilkan]')
}

export function replaceCardsWithReferences(text: string): string {
  return text.replace(CARD_BLOCK_REGEX, block => {
    const firstLine = block.indexOf('\n')
    const type = block.slice(8, firstLine).trim()
    if (!['transaction', 'budget', 'goal', 'debt', 'asset', 'maintenance'].includes(type)) return '[kartu ditampilkan]'
    try {
      const row = JSON.parse(block.slice(firstLine + 1, -3).trim())
      if (typeof row?.id === 'string' && /^[0-9a-f-]{36}$/i.test(row.id)) {
        return '[referensi lama ' + type + ' id=' + row.id + '; baca ulang dari database]'
      }
    } catch { /* Malformed legacy cards have no usable reference. */ }
    return '[kartu ditampilkan]'
  })
}

function truncateToolResult(content: string): string {
  if (content.length <= TOOL_RESULT_MAX_CHARS) return content
  return content.slice(0, TOOL_RESULT_MAX_CHARS) + '…[dipangkas]'
}

// One turn = a 'user' row up to (excluding) the next 'user' row.
// Leading rows before the first 'user' row are remnants of a truncated turn — dropped.
function groupTurns(rows: ChatHistoryRow[]): ChatHistoryRow[][] {
  const firstUser = rows.findIndex((r) => r.role === 'user')
  if (firstUser === -1) return []
  const turns: ChatHistoryRow[][] = []
  let current: ChatHistoryRow[] = []
  for (const row of rows.slice(firstUser)) {
    if (row.role === 'user' && current.length > 0) {
      turns.push(current)
      current = []
    }
    current.push(row)
  }
  if (current.length > 0) turns.push(current)
  return turns
}

function convertFullTurn(turn: ChatHistoryRow[]): Msg[] {
  const messages: Msg[] = []
  for (let index = 0; index < turn.length; index++) {
    const row = turn[index]
    if (row.role === 'user' || row.role === 'assistant') {
      messages.push({ role: row.role, content: row.content })
      continue
    }
    if (row.role !== 'tool_call' || !Array.isArray(row.tool_calls_json)) continue
    const answers = new Map<string, string>()
    while (turn[index + 1]?.role === 'tool') {
      const result = turn[++index]
      if (result.tool_call_id) answers.set(result.tool_call_id, result.content)
    }
    const calls: OpenAI.Chat.ChatCompletionMessageToolCall[] = []
    const emitted = new Set<string>()
    for (const entry of row.tool_calls_json) {
      if (!entry || typeof entry.id !== 'string' || typeof entry.function?.name !== 'string' ||
          typeof entry.function?.arguments !== 'string' || !answers.has(entry.id) || emitted.has(entry.id)) continue
      calls.push({ id: entry.id, type: 'function', function: { name: entry.function.name, arguments: entry.function.arguments } })
      emitted.add(entry.id)
    }
    if (!calls.length) continue
    messages.push({ role: 'assistant', content: row.content || null, tool_calls: calls })
    for (const call of calls) {
      messages.push({ role: 'tool', tool_call_id: call.id, content: truncateToolResult(answers.get(call.id)!) })
    }
  }
  return messages
}

// Old turns keep only user/assistant text; card JSON is replaced so stale
// "confirmation examples" stop teaching the model to skip tools.
function convertTextOnlyTurn(turn: ChatHistoryRow[]): Msg[] {
  const msgs: Msg[] = []
  for (const row of turn) {
    if (row.role === 'user') {
      msgs.push({ role: 'user', content: row.content })
    } else if (row.role === 'assistant' && row.content) {
      msgs.push({ role: 'assistant', content: stripCardBlocks(row.content) })
    }
  }
  return msgs
}

export function buildHistoryWindow(rows: ChatHistoryRow[]): Msg[] {
  const turns = groupTurns(rows)
  const kept: Msg[][] = []
  let usedChars = 0
  for (let i = turns.length - 1; i >= 0; i--) {
    const distanceFromEnd = turns.length - 1 - i
    const msgs =
      distanceFromEnd < FULL_TURNS ? convertFullTurn(turns[i]) : convertTextOnlyTurn(turns[i])
    const chars = JSON.stringify(msgs).length
    if (kept.length > 0 && usedChars + chars > WINDOW_CHAR_BUDGET) break
    usedChars += chars
    kept.push(msgs)
  }
  return kept.reverse().flat()
}
