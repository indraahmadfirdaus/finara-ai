import { tools } from './tools'
import { DEEPSEEK_MODEL, getDeepseekClient } from './client'
import type { Provider } from '../chat/plan'

export const completePlan: Provider = async (messages, signal) => {
  const result = await getDeepseekClient().chat.completions.create({
    model: DEEPSEEK_MODEL,
    messages,
    tools,
    tool_choice: 'auto',
    response_format: { type: 'json_object' },
    max_tokens: 3000,
    temperature: 0.1,
    ...{ thinking: { type: 'disabled' } },
  }, { signal, maxRetries: 0, timeout: 18_000 })
  const choice = result.choices[0]
  if (!choice || !['stop', 'tool_calls'].includes(choice.finish_reason)) throw new Error('Incomplete DeepSeek response')
  const calls = (choice.message.tool_calls ?? []).map(call => {
    if (call.type !== 'function' || !call.id) throw new Error('Invalid DeepSeek tool call')
    return { id: call.id, name: call.function.name, args: call.function.arguments }
  })
  return { text: choice.message.content ?? '', calls }
}
