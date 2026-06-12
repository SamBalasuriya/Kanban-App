'use client'

import { useState, useRef } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  closestCenter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { createClient } from '@/lib/supabase/client'
import type { ColumnWithCards, Card } from '@/types'
import KanbanColumn from './KanbanColumn'
import KanbanCard from './KanbanCard'
import CreateColumnForm from './CreateColumnForm'

interface Props {
  boardId: string
  initialColumns: ColumnWithCards[]
}

export default function KanbanBoard({ boardId, initialColumns }: Props) {
  const [columns, setColumns] = useState<ColumnWithCards[]>(initialColumns)
  const [activeCard, setActiveCard] = useState<Card | null>(null)
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null)
  const dragSourceColumnId = useRef<string | null>(null)
  const supabase = createClient()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  function findColumnByCardId(cardId: UniqueIdentifier) {
    return columns.find((col) => col.cards.some((c) => c.id === cardId))
  }

  function handleDragStart(event: DragStartEvent) {
    if (event.active.data.current?.type === 'card') {
      setActiveCard(event.active.data.current.card)
      dragSourceColumnId.current = event.active.data.current.columnId
    } else if (event.active.data.current?.type === 'column') {
      setActiveColumnId(event.active.id as string)
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (!over || active.data.current?.type !== 'card') return

    const activeId = active.id
    const overId = over.id
    if (activeId === overId) return

    const activeCol = findColumnByCardId(activeId)
    if (!activeCol) return

    let overColId: string
    if (over.data.current?.type === 'card') {
      const overCol = findColumnByCardId(overId)
      if (!overCol) return
      overColId = overCol.id
    } else {
      overColId = overId as string
    }

    // Only handle cross-column moves in DragOver; same-column reorder is handled in DragEnd
    if (activeCol.id === overColId) return

    setColumns((prev) => {
      const next = prev.map((c) => ({ ...c, cards: [...c.cards] }))
      const srcCol = next.find((c) => c.id === activeCol.id)!
      const dstCol = next.find((c) => c.id === overColId)!

      const srcIdx = srcCol.cards.findIndex((c) => c.id === activeId)
      const [moved] = srcCol.cards.splice(srcIdx, 1)
      moved.column_id = dstCol.id

      if (over.data.current?.type === 'card') {
        const dstIdx = dstCol.cards.findIndex((c) => c.id === overId)
        dstCol.cards.splice(dstIdx, 0, moved)
      } else {
        dstCol.cards.push(moved)
      }

      return next
    })
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveCard(null)
    setActiveColumnId(null)
    const srcColId = dragSourceColumnId.current
    dragSourceColumnId.current = null

    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    // Column reorder
    if (active.data.current?.type === 'column') {
      const oldIdx = columns.findIndex((c) => c.id === activeId)
      const newIdx = columns.findIndex((c) => c.id === overId)
      if (oldIdx === newIdx) return
      const reordered = arrayMove(columns, oldIdx, newIdx)
      setColumns(reordered)
      await Promise.all(
        reordered.map((col, i) =>
          supabase.from('columns').update({ position: i }).eq('id', col.id)
        )
      )
      return
    }

    // Finalize same-column card order
    let finalColumns = columns
    const activeColIdx = columns.findIndex((c) => c.cards.some((card) => card.id === activeId))
    if (activeColIdx === -1) return

    if (over.data.current?.type === 'card') {
      const overColIdx = columns.findIndex((c) => c.cards.some((card) => card.id === overId))
      if (overColIdx === activeColIdx) {
        const oldIdx = columns[activeColIdx].cards.findIndex((c) => c.id === activeId)
        const newIdx = columns[activeColIdx].cards.findIndex((c) => c.id === overId)
        if (oldIdx !== newIdx) {
          finalColumns = columns.map((c, i) =>
            i === activeColIdx ? { ...c, cards: arrayMove(c.cards, oldIdx, newIdx) } : c
          )
          setColumns(finalColumns)
        }
      }
    }

    // Persist final positions to Supabase
    const finalCol = finalColumns.find((c) => c.cards.some((card) => card.id === activeId))
    if (!finalCol) return

    const saves: PromiseLike<unknown>[] = finalCol.cards.map((card, i) =>
      supabase.from('cards').update({ column_id: finalCol.id, position: i }).eq('id', card.id)
    )

    if (srcColId && srcColId !== finalCol.id) {
      const srcCol = finalColumns.find((c) => c.id === srcColId)
      if (srcCol) {
        srcCol.cards.forEach((card, i) => {
          saves.push(supabase.from('cards').update({ position: i }).eq('id', card.id))
        })
      }
    }

    await Promise.all(saves)
  }

  function addCard(columnId: string, card: Card) {
    setColumns((cols) =>
      cols.map((col) =>
        col.id === columnId ? { ...col, cards: [...col.cards, card] } : col
      )
    )
  }

  function removeCard(cardId: string, columnId: string) {
    setColumns((cols) =>
      cols.map((col) =>
        col.id === columnId ? { ...col, cards: col.cards.filter((c) => c.id !== cardId) } : col
      )
    )
  }

  function addColumn(column: ColumnWithCards) {
    setColumns((cols) => [...cols, column])
  }

  function removeColumn(columnId: string) {
    setColumns((cols) => cols.filter((c) => c.id !== columnId))
  }

  function renameColumn(columnId: string, title: string) {
    setColumns((cols) => cols.map((c) => (c.id === columnId ? { ...c, title } : c)))
  }

  const activeColumnData = columns.find((c) => c.id === activeColumnId)
  const columnIds = columns.map((c) => c.id)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="kanban-scroll flex gap-3 p-4 overflow-x-auto h-full items-start">
        <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              boardId={boardId}
              onAddCard={addCard}
              onRemoveCard={removeCard}
              onRemoveColumn={removeColumn}
              onRenameColumn={renameColumn}
            />
          ))}
        </SortableContext>
        <CreateColumnForm boardId={boardId} onAdd={addColumn} />
      </div>

      <DragOverlay>
        {activeCard && (
          <KanbanCard
            card={activeCard}
            columnId={activeCard.column_id}
            boardId={boardId}
            isDragOverlay
          />
        )}
        {activeColumnData && (
          <div className="opacity-75 rotate-2">
            <KanbanColumn
              column={activeColumnData}
              boardId={boardId}
              onAddCard={() => {}}
              onRemoveCard={() => {}}
              onRemoveColumn={() => {}}
              onRenameColumn={() => {}}
              isDragOverlay
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
