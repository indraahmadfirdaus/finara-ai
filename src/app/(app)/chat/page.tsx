'use client'

import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowDown, Coffee, History, SquarePen } from 'lucide-react'
import ChatBubble, { type Message } from '@/components/chat/ChatBubble'
import ChatInput from '@/components/chat/ChatInput'
import ChatWelcome from '@/components/chat/ChatWelcome'
import HistoryDrawer from '@/components/chat/HistoryDrawer'
import { parseContent } from '@/components/chat/StreamingText'
import MascotOrb, { type MascotState } from '@/components/landing/MascotOrb'
import { createClient } from '@/lib/supabase/client'
import '@/components/chat/chat.css'

const SESSION_KEY = 'finara_chat_session_id'

function responseMood(content: string): MascotState {
  let mood: MascotState = 'idle'
  for (const segment of parseContent(content)) {
    if (!['transaction', 'budget', 'goal'].includes(segment.type)) continue
    try {
      const data = JSON.parse(segment.content)
      if (segment.type === 'transaction' && data._action === 'created') return 'happy'
      if (segment.type === 'goal') {
        const target = data.target ?? data.target_amount ?? 0
        const current = data.current ?? data.current_amount ?? 0
        if (target > 0 && (data.percent ?? current / target * 100) >= 100) return 'happy'
      }
      if (segment.type === 'budget') {
        const limit = data.limit ?? data.limit_amount ?? 0
        if (limit > 0 && (data.percent ?? (data.used ?? 0) / limit * 100) >= 80) mood = 'worried'
      }
    } catch { /* Ignore malformed card payloads. */ }
  }
  return mood
}

export default function ChatPage() {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [reaction, setReaction] = useState<MascotState>('idle')
  const [showJump, setShowJump] = useState(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const transcriptRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)
  const abortRef = useRef<AbortController | null>(null)

  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current
    if (container) container.scrollTop = container.scrollHeight
  }, [])

  useLayoutEffect(() => {
    if (autoScrollRef.current) scrollToBottom()
  }, [messages, scrollToBottom])

  useEffect(() => {
    const content = transcriptRef.current
    const container = scrollContainerRef.current
    if (!content || !container) return
    const observer = new ResizeObserver(() => {
      if (autoScrollRef.current) scrollToBottom()
    })
    observer.observe(content)
    observer.observe(container)
    return () => observer.disconnect()
  }, [scrollToBottom])

  useEffect(() => {
    const viewport = window.visualViewport
    const shell = shellRef.current
    if (!shell) return

    const visibleHeight = () => viewport?.height ?? window.innerHeight
    let restingHeight = visibleHeight()
    let width = window.innerWidth
    let frame = 0

    const update = () => {
      frame = 0
      const height = visibleHeight()
      const editing = document.activeElement?.id === 'chat-message'
      if (width !== window.innerWidth) {
        width = window.innerWidth
        restingHeight = height
      }
      const atDefaultZoom = (viewport?.scale ?? 1) === 1
      // A small height change can come from the browser toolbar alone.
      const keyboardOpen = atDefaultZoom && restingHeight - height >= 120
        && (editing || shell.hasAttribute('data-keyboard-open'))

      if (atDefaultZoom && !keyboardOpen && (!editing || height > restingHeight)) {
        restingHeight = height
      }
      shell.toggleAttribute('data-keyboard-open', keyboardOpen)
      const inset = keyboardOpen && viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0
      shell.style.setProperty('--keyboard-inset', inset + 'px')
    }

    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    window.addEventListener('resize', scheduleUpdate)
    viewport?.addEventListener('resize', scheduleUpdate)
    viewport?.addEventListener('scroll', scheduleUpdate)
    shell.addEventListener('focusin', scheduleUpdate)
    shell.addEventListener('focusout', scheduleUpdate)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', scheduleUpdate)
      viewport?.removeEventListener('resize', scheduleUpdate)
      viewport?.removeEventListener('scroll', scheduleUpdate)
      shell.removeEventListener('focusin', scheduleUpdate)
      shell.removeEventListener('focusout', scheduleUpdate)
    }
  }, [])

  useEffect(() => {
    if (reaction === 'idle') return
    const timer = setTimeout(() => setReaction('idle'), 2300)
    return () => clearTimeout(timer)
  }, [reaction])

  useEffect(() => {
    const supabase = createClient()

    const existing = sessionStorage.getItem(SESSION_KEY)
    const id = existing ?? crypto.randomUUID()
    if (!existing) sessionStorage.setItem(SESSION_KEY, id)
    const frame = requestAnimationFrame(() => setSessionId(id))
    let active = true
    if (existing) {
      // Restore messages for existing session so navigating away and back keeps history
      supabase
        .from('chat_history')
        .select('id, role, content, created_at')
        .eq('session_id', existing)
        .in('role', ['user', 'assistant'])
        .order('created_at', { ascending: true })
        .limit(200)
        .then(({ data }) => {
          if (active && data && data.length > 0) {
            setMessages(
              data.map((r) => ({
                id: r.id as string,
                role: r.role as 'user' | 'assistant',
                content: r.content as string,
              }))
            )
          }
        })
    }
    return () => { active = false; cancelAnimationFrame(frame) }
  }, [])

  function handleStop() {
    abortRef.current?.abort()
  }

  const sendMessage = useCallback(async (text?: string, displayText?: string) => {
    const msg = (text ?? input).trim()
    if (!msg || !sessionId || abortRef.current) return

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: msg, displayContent: displayText }
    const typingMsg: Message = { id: Date.now().toString() + '-typing', role: 'assistant', content: '', isTyping: true }

    autoScrollRef.current = true
    setShowJump(false)
    setReaction('idle')
    setMessages((prev) => [...prev, userMsg, typingMsg])
    setInput('')
    setLoading(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: msg }], session_id: sessionId }),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error('API error')

      const reader = res.body?.getReader()
      if (!reader) throw new Error('No stream')

      const decoder = new TextDecoder()
      let assistantContent = ''
      const assistantId = typingMsg.id

      setMessages((prev) => prev.map((m) => m.isTyping ? { ...m, id: assistantId, isTyping: false, isStreaming: true } : m))

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        for (const line of decoder.decode(value).split('\n')) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6))
            if (event.type === 'text') {
              assistantContent += event.content
              setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, content: assistantContent, isStreaming: true } : m))
            } else if (event.type === 'navigate') {
              router.push(event.page)
            } else if (event.type === 'done') {
              setReaction(responseMood(assistantContent))
              if (event.session_id) setSessionId(event.session_id)
              setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, isStreaming: false } : m))
            }
          } catch { /* skip */ }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        // User cancelled — stop gracefully without showing an error
        setMessages((prev) => prev.map((m) => m.isTyping ? { ...m, isTyping: false, content: '' } : m.isStreaming ? { ...m, isStreaming: false } : m))
      } else {
        setReaction('error')
        setMessages((prev) =>
          prev.filter((m) => !m.isTyping).concat({
            id: Date.now().toString(),
            role: 'assistant',
            content: 'Jawaban gagal dimuat. Coba kirim ulang.',
          })
        )
      }
    } finally {
      abortRef.current = null
      setLoading(false)
    }
  }, [input, router, sessionId])

  function startNewChat() {
    if (abortRef.current) return
    autoScrollRef.current = true
    setShowJump(false)
    const newId = crypto.randomUUID()
    sessionStorage.setItem(SESSION_KEY, newId)
    setSessionId(newId)
    setMessages([])
    setInput('')
  }


  return (
    <>
      <div className="chat-workspace" ref={shellRef}>
        <header className="chat-header">
          <div className="chat-header-title">
            {messages.length > 0 && <MascotOrb state={loading ? 'thinking' : reaction} size={37} />}
            <h1>Obrolan</h1>
          </div>
          <div className="chat-header-actions">
            <Link href="/support" className="icon-button chat-mobile-support" aria-label="Dukung pengembang" title="Dukung pengembang"><Coffee size={18} /></Link>
            <button className="icon-button" type="button" onClick={() => setHistoryOpen(true)} disabled={loading} aria-label="Riwayat chat" title="Riwayat chat"><History size={19} /></button>
            <button className="icon-button" type="button" onClick={startNewChat} disabled={loading || messages.length === 0} aria-label="Chat baru" title="Chat baru"><SquarePen size={18} /></button>
          </div>
        </header>
        <div className="chat-reading">
          <div
            className="chat-scroll"
            ref={scrollContainerRef}
            onScroll={e => {
              const container = e.currentTarget
              const near = container.scrollHeight - container.scrollTop - container.clientHeight < 80
              autoScrollRef.current = near
              setShowJump(!near)
            }}
          >
            <div ref={transcriptRef} className="chat-scroll-content">
              {messages.length === 0 ? (
                <ChatWelcome onHint={sendMessage} disabled={!sessionId} />
              ) : (
                <div className="chat-transcript chat-width" aria-label="Percakapan">
                  {messages.map(msg => <ChatBubble key={msg.id} message={msg} />)}
                </div>
              )}
            </div>
          </div>
          {showJump && messages.length > 0 && (
            <button type="button" className="chat-jump" onClick={() => { autoScrollRef.current = true; setShowJump(false); scrollToBottom() }}>
              <ArrowDown size={15} /> Terbaru
            </button>
          )}
        </div>
        <ChatInput
          value={input}
          onChange={setInput}
          onSubmit={sendMessage}
          onStop={handleStop}
          onScan={(ocrText, _imageUrl, fileName) => {
            const prompt = '[scan:' + fileName + ']\nIni hasil scan struk/invoice:\n\n' + ocrText + '\n\nTolong parse dan catat transaksinya.'
            sendMessage(prompt)
          }}
          loading={loading}
        />
      </div>
      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onRestore={(msgs, sid) => {
          sessionStorage.setItem(SESSION_KEY, sid)
          autoScrollRef.current = true
          setSessionId(sid)
          setMessages(msgs)
        }}
      />
    </>
  )
}
