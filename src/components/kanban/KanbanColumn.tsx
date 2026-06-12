'use client'

import { useState, useRef, useEffect } from 'react'
import { useSortable, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createClient } from '@/lib/supabase/client'
import type { ColumnWithCards, Card } from '@/types'
import KanbanCard from './KanbanCard'
import CreateCardForm from './CreateCardForm'

const COLORS = [
  { id: 'gray',   hex: '#e5e7eb', label: 'Gray'   },
  { id: 'blue',   hex: '#93c5fd', label: 'Blue'   },
  { id: 'sky',    hex: '#7dd3fc', label: 'Sky'    },
  { id: 'green',  hex: '#86efac', label: 'Green'  },
  { id: 'teal',   hex: '#5eead4', label: 'Teal'   },
  { id: 'yellow', hex: '#fde047', label: 'Yellow' },
  { id: 'orange', hex: '#fdba74', label: 'Orange' },
  { id: 'red',    hex: '#fca5a5', label: 'Red'    },
  { id: 'purple', hex: '#d8b4fe', label: 'Purple' },
  { id: 'pink',   hex: '#f9a8d4', label: 'Pink'   },
]

function resolveHex(colorId: string | null | undefined) {
  return COLORS.find((c) => c.id === colorId)?.hex ?? COLORS[0].hex
}

interface Props {
  column: ColumnWithCards
  boardId: string
  onAddCard: (columnId: string, card: Card) => void
  onRemoveCard: (cardId: string, columnId: string) => void
  onRemoveColumn: (columnId: string) => void
  onRenameColumn: (columnId: string, title: string) => void
  isDragOverlay?: boolean
}

export default function KanbanColumn({
  column,
  boardId,
  onAddCard,
  onRemoveCard,
  onRemoveColumn,
  onRenameColumn,
  isDragOverlay,
}: Props) {
  const [addingCard, setAddingCard] = useState(false)
  const [isRenaming, setIsRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState(column.title)
  const [color, setColor] = useState(column.color ?? 'gray')
  const [showMenu, setShowMenu] = useState(false)
  const [showColorGrid, setShowColorGrid] = useState(false)
  const renameInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isRenaming) renameInputRef.current?.select()
  }, [isRenaming])

  useEffect(() => {
    if (!showMenu) return
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
        setShowColorGrid(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [showMenu])

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: column.id,
    data: { type: 'column', column },
    disabled: isDragOverlay,
  })

  const cardIds = column.cards.map((c) => c.id)

  async function handleDeleteColumn() {
    if (!confirm(`Delete "${column.title}" and all its cards?`)) return
    onRemoveColumn(column.id)
    const supabase = createClient()
    await supabase.from('columns').delete().eq('id', column.id)
  }

  async function handleRenameSubmit() {
    const trimmed = renameValue.trim()
    setIsRenaming(false)
    if (!trimmed || trimmed === column.title) {
      setRenameValue(column.title)
      return
    }
    onRenameColumn(column.id, trimmed)
    const supabase = createClient()
    await supabase.from('columns').update({ title: trimmed }).eq('id', column.id)
  }

  function handleRenameClick() {
    setShowMenu(false)
    setShowColorGrid(false)
    setRenameValue(column.title)
    setIsRenaming(true)
  }

  async function handleColorSelect(colorId: string) {
    setColor(colorId)
    setShowMenu(false)
    setShowColorGrid(false)
    const supabase = createClient()
    await supabase.from('columns').update({ color: colorId }).eq('id', column.id)
  }

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        backgroundColor: resolveHex(color),
      }}
      className={`w-72 shrink-0 rounded-xl flex flex-col max-h-full ${isDragging ? 'opacity-30' : ''}`}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2.5 cursor-grab active:cursor-grabbing select-none"
        {...attributes}
        {...listeners}
      >
        {/* Title / rename input */}
        {isRenaming ? (
          <input
            ref={renameInputRef}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={handleRenameSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRenameSubmit()
              if (e.key === 'Escape') { setRenameValue(column.title); setIsRenaming(false) }
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="font-semibold text-gray-800 text-sm bg-transparent border-b-2 border-blue-500 focus:outline-none flex-1 mr-2"
          />
        ) : (
          <span className="font-semibold text-gray-800 text-sm">
            {column.title}
            <span className="ml-2 text-gray-400 font-normal text-xs">{column.cards.length}</span>
          </span>
        )}

        {/* Right controls */}
        <div
          className="flex items-center gap-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* 3-dot menu */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => { setShowMenu((v) => !v); setShowColorGrid(false) }}
              className="text-gray-500 hover:text-gray-800 hover:bg-black/10 rounded w-6 h-6 flex items-center justify-center transition-colors"
              title="Options"
            >
              <svg width="14" height="14" viewBox="0 0 4 16" fill="currentColor">
                <circle cx="2" cy="2"  r="1.5" />
                <circle cx="2" cy="8"  r="1.5" />
                <circle cx="2" cy="14" r="1.5" />
              </svg>
            </button>

            {showMenu && (
              <div className="absolute top-8 right-0 bg-white rounded-xl shadow-xl border border-gray-200 z-30 w-44 overflow-hidden">
                <button
                  onClick={handleRenameClick}
                  className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2.5"
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" className="text-gray-500 shrink-0">
                    <path d="M12.854.146a.5.5 0 0 0-.707 0L10.5 1.793 14.207 5.5l1.647-1.646a.5.5 0 0 0 0-.708zm.646 6.061L9.793 2.5 3.293 9H3.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.207zm-7.468 7.468A.5.5 0 0 1 6 13.5V13h-.5a.5.5 0 0 1-.5-.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.5-.5V10h-.5a.499.499 0 0 1-.175-.032l-.179.178a.5.5 0 0 0-.11.168l-2 5a.5.5 0 0 0 .65.65l5-2a.5.5 0 0 0 .168-.11z"/>
                  </svg>
                  Rename
                </button>
                <button
                  onClick={() => setShowColorGrid((v) => !v)}
                  className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2.5"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className="text-blue-500 shrink-0">
                    <path d="M12 2C12 2 4 10.5 4 15a8 8 0 0 0 16 0C20 10.5 12 2 12 2z"/>
                  </svg>
                  <span className="flex-1">Colour</span>
                  <svg
                    width="11" height="11" viewBox="0 0 12 12" fill="currentColor"
                    className={`text-gray-400 transition-transform shrink-0 ${showColorGrid ? 'rotate-180' : ''}`}
                  >
                    <path d="M6 8L1 3h10z" />
                  </svg>
                </button>

                {showColorGrid && (
                  <div className="px-3 pb-3 pt-1 border-t border-gray-100">
                    <div className="grid grid-cols-5 gap-2 mt-2">
                      {COLORS.map((c) => (
                        <button
                          key={c.id}
                          title={c.label}
                          onClick={() => handleColorSelect(c.id)}
                          style={{ backgroundColor: c.hex }}
                          className={`w-8 h-8 rounded-lg transition-transform hover:scale-110 ${
                            color === c.id
                              ? 'ring-2 ring-gray-600 ring-offset-1 scale-110'
                              : 'ring-1 ring-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Delete */}
          <button
            onClick={handleDeleteColumn}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 transition-colors"
          >
            ×
          </button>
        </div>
      </div>

      {/* Cards */}
      <div className="flex-1 overflow-y-auto kanban-scroll px-2 space-y-2 pb-1 min-h-[2px]">
        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
          {column.cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              columnId={column.id}
              boardId={boardId}
              onRemove={() => onRemoveCard(card.id, column.id)}
            />
          ))}
        </SortableContext>
      </div>

      {/* Add card */}
      <div className="px-2 pb-2 pt-1">
        {addingCard ? (
          <CreateCardForm
            columnId={column.id}
            nextPosition={column.cards.length}
            onAdd={(card) => { onAddCard(column.id, card) }}
            onCancel={() => setAddingCard(false)}
          />
        ) : (
          <button
            onClick={() => setAddingCard(true)}
            className="w-full text-left text-gray-500 hover:text-gray-900 hover:bg-black/10 rounded-lg px-3 py-2 text-sm transition-colors"
          >
            + Add a card
          </button>
        )}
      </div>
    </div>
  )
}
