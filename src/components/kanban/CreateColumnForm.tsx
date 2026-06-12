'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ColumnWithCards } from '@/types'

interface Props {
  boardId: string
  onAdd: (column: ColumnWithCards) => void
}

export default function CreateColumnForm({ boardId, onAdd }: Props) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    setLoading(true)

    const supabase = createClient()
    const { data: existing } = await supabase
      .from('columns')
      .select('position')
      .eq('board_id', boardId)
      .order('position', { ascending: false })
      .limit(1)

    const nextPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0

    const { data, error } = await supabase
      .from('columns')
      .insert({ board_id: boardId, title: trimmed, position: nextPosition })
      .select()
      .single()

    setLoading(false)
    if (!error && data) {
      onAdd({ ...data, cards: [] } as ColumnWithCards)
      setTitle('')
      setEditing(false)
    }
  }

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="w-72 shrink-0 bg-black/20 hover:bg-black/30 text-white rounded-xl px-4 py-3 text-sm font-medium text-left transition-colors"
      >
        + Add another list
      </button>
    )
  }

  return (
    <div className="w-72 shrink-0 bg-gray-100 rounded-xl p-3">
      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter list title…"
          className="w-full px-3 py-2 text-sm bg-white rounded-lg border border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setEditing(false)
              setTitle('')
            }
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={loading || !title.trim()}
            className="bg-blue-600 text-white text-sm px-3 py-1.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Adding…' : 'Add list'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false)
              setTitle('')
            }}
            className="text-gray-500 hover:text-gray-800 text-2xl leading-none transition-colors"
          >
            ×
          </button>
        </div>
      </form>
    </div>
  )
}
