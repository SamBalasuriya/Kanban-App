'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import Header from '@/components/layout/Header'
import BoardsGrid from '@/components/boards/BoardsGrid'
import type { Board } from '@/types'
import type { User } from '@supabase/supabase-js'

export default function BoardsDashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [boards, setBoards] = useState<Board[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const supabase = createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) {
      window.location.href = '/login'
      return
    }
    setUser(session.user)
    const { data } = await supabase
      .from('boards')
      .select('*')
      .order('created_at', { ascending: false })
    setBoards(data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  if (loading) {
    return (
      <div className="min-h-full bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-full bg-gray-50">
      <Header user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">My Boards</h2>
        <BoardsGrid boards={boards} userId={user.id} onRefresh={refresh} />
      </main>
    </div>
  )
}
