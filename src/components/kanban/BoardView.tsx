'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Header from '@/components/layout/Header'
import KanbanBoard from './KanbanBoard'
import type { ColumnWithCards, Card } from '@/types'
import type { User } from '@supabase/supabase-js'

interface Props {
  boardId: string
}

export default function BoardView({ boardId }: Props) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [board, setBoard] = useState<{ id: string; title: string } | null>(null)
  const [columns, setColumns] = useState<ColumnWithCards[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      const supabase = createClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) {
        window.location.href = '/login'
        return
      }
      setUser(session.user)

      const { data: boardData } = await supabase
        .from('boards')
        .select('*')
        .eq('id', boardId)
        .single()
      if (!boardData) {
        router.push('/')
        return
      }
      setBoard(boardData)

      const { data: columnsData } = await supabase
        .from('columns')
        .select('*, cards(*)')
        .eq('board_id', boardId)
        .order('position')

      const sorted: ColumnWithCards[] = (columnsData || []).map((col) => ({
        ...col,
        cards: ((col.cards as Card[]) || []).sort((a, b) => a.position - b.position),
      }))
      setColumns(sorted)
      setLoading(false)
    }
    fetchData()
  }, [boardId, router])

  async function handleDeleteBoard() {
    if (!confirm('Delete this board and all its contents? This cannot be undone.')) return
    const supabase = createClient()
    await supabase.from('boards').delete().eq('id', boardId)
    router.push('/')
  }

  if (loading) {
    return (
      <div
        className="h-full flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #1e40af 0%, #7c3aed 100%)' }}
      >
        <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user || !board) return null

  return (
    <div
      className="h-full flex flex-col"
      style={{ background: 'linear-gradient(135deg, #1e40af 0%, #7c3aed 100%)' }}
    >
      <Header
        user={user}
        boardTitle={board.title}
        boardId={board.id}
        onDeleteBoard={handleDeleteBoard}
      />
      <div className="flex-1 overflow-hidden">
        <KanbanBoard boardId={boardId} initialColumns={columns} />
      </div>
    </div>
  )
}
