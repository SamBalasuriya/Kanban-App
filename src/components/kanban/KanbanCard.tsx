'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createClient } from '@/lib/supabase/client'
import type { Card } from '@/types'
import CardDetailModal from './CardDetailModal'

interface Props {
  card: Card
  columnId: string
  boardId: string
  onRemove?: () => void
  isDragOverlay?: boolean
}

export default function KanbanCard({ card, columnId, boardId, onRemove, isDragOverlay }: Props) {
  const [showDetail, setShowDetail] = useState(false)
  const [currentCard, setCurrentCard] = useState(card)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: 'card', card, columnId },
    disabled: isDragOverlay,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    onRemove?.()
    const supabase = createClient()
    await supabase.from('cards').delete().eq('id', card.id)
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={() => !isDragOverlay && setShowDetail(true)}
        className={`bg-white rounded-lg px-3 py-2.5 shadow-sm cursor-pointer hover:shadow-md transition-shadow group relative ${
          isDragging ? 'opacity-30' : ''
        }`}
      >
        <p className="text-sm text-gray-800 pr-5 leading-snug">{currentCard.title}</p>
        {currentCard.description && (
          <p className="text-xs text-gray-400 mt-1 line-clamp-2 leading-snug">
            {currentCard.description}
          </p>
        )}
        {currentCard.due_date && (
          <span
            className={`inline-flex items-center gap-1 mt-1.5 text-[11px] font-medium px-1.5 py-0.5 rounded ${
              currentCard.due_date < new Date().toISOString().split('T')[0]
                ? 'bg-red-100 text-red-600'
                : 'bg-gray-100 text-gray-500'
            }`}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <rect x="3" y="4" width="18" height="18" rx="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            {new Date(currentCard.due_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        )}
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleDelete}
          className="absolute top-1.5 right-1.5 text-gray-300 hover:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity text-base leading-none w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100"
        >
          ×
        </button>
      </div>

      {showDetail && (
        <CardDetailModal
          card={currentCard}
          boardId={boardId}
          onClose={() => setShowDetail(false)}
          onSave={(updated) => setCurrentCard(updated)}
        />
      )}
    </>
  )
}
