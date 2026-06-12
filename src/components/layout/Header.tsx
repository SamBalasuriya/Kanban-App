'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

interface Props {
  user: User
  boardTitle?: string
  boardId?: string
  onDeleteBoard?: () => Promise<void>
}

export default function Header({ user, boardTitle, boardId, onDeleteBoard }: Props) {
  const router = useRouter()
  const onBoard = Boolean(boardTitle)

  async function handleDeleteBoard() {
    if (!confirm('Delete this board and all its contents? This cannot be undone.')) return
    if (onDeleteBoard) await onDeleteBoard()
  }

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header
      className={`flex items-center justify-between px-4 py-3 ${
        onBoard ? 'bg-black/20 backdrop-blur-sm' : 'bg-white border-b border-gray-200'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/"
          className={`font-bold text-lg shrink-0 ${onBoard ? 'text-white' : 'text-blue-600'}`}
        >
          Kanban
        </Link>
        {boardTitle && (
          <>
            <span className="text-white/50 shrink-0">/</span>
            <span className="font-semibold text-white truncate">{boardTitle}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`text-sm hidden sm:block ${onBoard ? 'text-white/70' : 'text-gray-500'}`}
        >
          {user.email}
        </span>

        {boardId && onDeleteBoard && (
          <button
            onClick={handleDeleteBoard}
            className="text-sm px-3 py-1.5 rounded-lg bg-red-500/80 text-white hover:bg-red-600 transition-colors"
          >
            Delete board
          </button>
        )}

        <button
          onClick={handleSignOut}
          className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
            onBoard
              ? 'bg-white/20 text-white hover:bg-white/30'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Sign out
        </button>
      </div>
    </header>
  )
}
