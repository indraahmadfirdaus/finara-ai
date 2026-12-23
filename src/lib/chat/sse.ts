import { z } from 'zod'
import { navigation } from './operations.ts'

const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), content: z.string() }),
  z.object({ type: z.literal('navigate'), page: navigation }),
  z.object({ type: z.literal('data_changed') }),
  z.object({ type: z.literal('warning'), message: z.string() }),
  z.object({ type: z.literal('error'), message: z.string() }),
  z.object({ type: z.literal('done'), session_id: z.uuid() }),
])

export type ChatEvent = z.infer<typeof eventSchema>

export async function* readChatEvents(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffered = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffered += decoder.decode(value, { stream: !done })
      let separator = /\r?\n\r?\n/.exec(buffered)
      while (separator) {
        const frame = buffered.slice(0, separator.index)
        buffered = buffered.slice(separator.index + separator[0].length)
        const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).replace(/^ /, '')).join('\n')
        if (data) yield eventSchema.parse(JSON.parse(data))
        separator = /\r?\n\r?\n/.exec(buffered)
      }
      if (buffered.length > 256_000) throw new Error('Chat event is too large')
      if (done) {
        if (buffered.trim()) throw new Error('Chat event was interrupted')
        return
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
