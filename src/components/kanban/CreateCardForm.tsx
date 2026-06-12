'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Card } from '@/types'

interface Props {
  columnId: string
  nextPosition: number
  onAdd: (card: Card) => void
  onCancel: () => void
}

export default function CreateCardForm({ columnId, nextPosition, onAdd, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    setLoading(true)

    const supabase = createClient()
    const { data, error } = await supabase
      .from('cards')
      .insert({ column_id: columnId, title: trimmed, position: nextPosition })
      .select()
      .single()

    setLoading(false)
    if (!error && data) {
      onAdd(data as Card)
      setTitle('')
      textareaRef.current?.focus()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <textarea
        ref={textareaRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Enter a title for this card…"
        rows={3}
        className="w-full px-3 py-2 text-sm bg-white rounded-lg shadow-sm border border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSubmit(e as unknown as React.FormEvent)
          }
          if (e.key === 'Escape') onCancel()
        }}
      />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={loading || !title.trim()}
          className="bg-blue-600 text-white text-sm px-3 py-1.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Adding…' : 'Add card'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-gray-500 hover:text-gray-800 text-2xl leading-none transition-colors"
        >
          ×
        </button>
      </div>
    </form>
  )
}
