'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowUp, Square } from 'lucide-react'
import ImageOCR from './ImageOCR'

interface ChatInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onStop: () => void
  onScan: (text: string, imageUrl: string, fileName: string) => void
  loading: boolean
}

export default function ChatInput({ value, onChange, onSubmit, onStop, onScan, loading }: ChatInputProps) {
  const field = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const textarea = field.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 116)}px`
  }, [value])

  return (
    <div className="chat-composer">
      <form className="chat-composer-form chat-width" onSubmit={e => { e.preventDefault(); onSubmit() }}>
        <ImageOCR disabled={loading} onResult={onScan} />
        <label className="sr-only" htmlFor="chat-message">Pesan untuk Finara</label>
        <textarea
          id="chat-message"
          ref={field}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              onSubmit()
            }
          }}
          placeholder="Tulis pesan atau unggah struk…"
          rows={1}
        />
        {loading ? (
          <button className="finara-button" type="button" aria-label="Hentikan respons" onClick={onStop}>
            <Square size={17} />
          </button>
        ) : (
          <button className="finara-button" type="submit" aria-label="Kirim pesan" disabled={!value.trim()}>
            <ArrowUp size={20} />
          </button>
        )}
      </form>
    </div>
  )
}
