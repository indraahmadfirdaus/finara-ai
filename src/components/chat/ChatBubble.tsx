'use client'

import { FileImage } from 'lucide-react'
import StreamingText from './StreamingText'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  displayContent?: string
  isStreaming?: boolean
  isTyping?: boolean
}

export default function ChatBubble({ message }: { message: Message }) {
  if (message.role === 'user') {
    const fileName = message.content.match(/^\[scan:(.+?)\]\n/)?.[1]
    return (
      <article className="chat-user-message" aria-label="Pesan Anda">
        {fileName ? (
          <div className="flex items-center gap-3">
            <FileImage size={18} aria-hidden="true" />
            <div><p className="font-semibold">{fileName}</p><p className="metadata">Struk dipindai</p></div>
          </div>
        ) : <p className="whitespace-pre-wrap">{message.displayContent ?? message.content}</p>}
      </article>
    )
  }
  if (!message.content && !message.isTyping && !message.isStreaming) return null
  return (
    <article className="chat-assistant-message" aria-busy={message.isStreaming || message.isTyping || undefined}>
      <span className="metadata">Finara</span>
      {message.isTyping ? (
        <p className="text-sm" role="status" style={{ color: 'var(--text-secondary)' }}>Menyiapkan jawaban…</p>
      ) : <StreamingText content={message.content} isStreaming={message.isStreaming} />}
    </article>
  )
}
