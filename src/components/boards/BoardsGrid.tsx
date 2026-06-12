'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Board } from '@/types'

const BOARD_GRADIENTS = [
  'from-blue-500 to-blue-700',
  'from-purple-500 to-purple-700',
  'from-emerald-500 to-emerald-700',
  'from-orange-500 to-orange-700',
  'from-pink-500 to-pink-700',
  'from-teal-500 to-teal-700',
  'from-red-500 to-red-700',
  'from-indigo-500 to-indigo-700',
]

interface Props {
  boards: Board[]
  userId: string
  onRefresh: () => Promise<void>
}

export default function BoardsGrid({ boards, userId, onRefresh }: Props) {
  const [showModal, setShowModal] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleOpenModal() {
    setError(null)
    setShowModal(true)
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const title = (formData.get('title') as string).trim()
    if (!title) {
      setError('Title is required')
      return
    }
    startTransition(async () => {
      const supabase = createClient()
      const { data: board, error: dbError } = await supabase
        .from('boards')
        .insert({ title, user_id: userId })
        .select()
        .single()
      if (dbError || !board) {
        setError(dbError?.message ?? 'Failed to create board')
      } else {
        const defaultColumns = ['To Do', 'In progress', 'Confirm complete', 'Done']
        await supabase.from('columns').insert(
          defaultColumns.map((colTitle, i) => ({
            board_id: board.id,
            title: colTitle,
            position: i,
          }))
        )
        setShowModal(false)
        setError(null)
        await onRefresh()
      }
    })
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {boards.map((board, i) => (
          <Link key={board.id} href={`/board/${board.id}`} className="group block">
            <div
              className={`bg-gradient-to-br ${
                BOARD_GRADIENTS[i % BOARD_GRADIENTS.length]
              } rounded-xl p-4 h-24 flex items-end shadow-sm group-hover:shadow-md group-hover:scale-[1.02] transition-all duration-150`}
            >
              <span className="text-white font-semibold text-sm leading-tight line-clamp-2">
                {board.title}
              </span>
            </div>
          </Link>
        ))}

        <button
          onClick={handleOpenModal}
          className="bg-gray-200 hover:bg-gray-300 rounded-xl p-4 h-24 flex flex-col items-center justify-center gap-1 text-gray-600 hover:text-gray-800 transition-colors"
        >
          <span className="text-2xl leading-none font-light">+</span>
          <span className="text-sm font-medium">New board</span>
        </button>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-gray-900 mb-4">Create board</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                name="title"
                required
                autoFocus
                placeholder="Board title"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
              {error && <p className="text-red-600 text-sm">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  {isPending ? 'Creating…' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-xl font-semibold text-sm hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
