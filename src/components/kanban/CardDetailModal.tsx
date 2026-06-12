'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Card, Attachment } from '@/types'

interface Props {
  card: Card
  boardId: string
  onClose: () => void
  onSave: (updated: Card) => void
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function formatDueDate(dateStr: string) {
  const today = todayStr()
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowStr = tomorrow.toISOString().split('T')[0]
  if (dateStr === today) return 'Today'
  if (dateStr === tomorrowStr) return 'Tomorrow'
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

function AttachmentThumbnail({ att }: { att: Attachment }) {
  const isImage = att.mime_type.startsWith('image/')
  const isPdf = att.mime_type === 'application/pdf'
  const isWord = att.mime_type.includes('word') || att.mime_type.includes('wordprocessingml')
  const isExcel = att.mime_type.includes('excel') || att.mime_type.includes('spreadsheet')

  if (isImage) {
    return (
      <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
    )
  }

  const bg = isPdf ? 'bg-red-50' : isWord ? 'bg-blue-50' : isExcel ? 'bg-green-50' : 'bg-gray-50'
  const textColor = isPdf ? 'text-red-600' : isWord ? 'text-blue-600' : isExcel ? 'text-green-600' : 'text-gray-500'
  const label = isPdf ? 'PDF' : isWord ? 'DOC' : isExcel ? 'XLS' : null

  return (
    <div className={`w-full h-full flex flex-col items-center justify-center gap-1 p-2 ${bg}`}>
      {label ? (
        <span className={`text-lg font-black tracking-tight ${textColor}`}>{label}</span>
      ) : (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" className={textColor}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8" fill="none" stroke="white" strokeWidth="1.5"/>
        </svg>
      )}
      <span className="text-[9px] text-center leading-tight line-clamp-2 px-1 text-gray-500 w-full">
        {att.name}
      </span>
    </div>
  )
}

export default function CardDetailModal({ card, onClose, onSave }: Props) {
  const [title, setTitle] = useState(card.title)
  const [description, setDescription] = useState(card.description ?? '')
  const [dueDate, setDueDate] = useState(card.due_date ?? '')
  const [saving, setSaving] = useState(false)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  useEffect(() => {
    async function loadAttachments() {
      const supabase = createClient()
      const { data } = await supabase
        .from('attachments')
        .select('*')
        .eq('card_id', card.id)
        .order('created_at', { ascending: true })
      setAttachments((data as Attachment[]) || [])
    }
    loadAttachments()
  }, [card.id])

  async function handleSave() {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) return
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('cards')
      .update({
        title: trimmedTitle,
        description: description.trim() || null,
        due_date: dueDate || null,
      })
      .eq('id', card.id)
    setSaving(false)
    if (!error) {
      onSave({ ...card, title: trimmedTitle, description: description.trim() || null, due_date: dueDate || null })
      onClose()
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const supabase = createClient()

    const ext = file.name.split('.').pop() ?? 'bin'
    const path = `${card.id}/${Date.now()}.${ext}`
    const { error: uploadError } = await supabase.storage
      .from('card-attachments')
      .upload(path, file)

    if (uploadError) {
      setUploading(false)
      alert(`Upload failed: ${uploadError.message}`)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    const { data: { publicUrl } } = supabase.storage
      .from('card-attachments')
      .getPublicUrl(path)

    const { data: att, error: dbError } = await supabase
      .from('attachments')
      .insert({ card_id: card.id, name: file.name, url: publicUrl, mime_type: file.type || 'application/octet-stream' })
      .select()
      .single()

    setUploading(false)
    if (!dbError && att) {
      setAttachments((prev) => [...prev, att as Attachment])
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleDeleteAttachment(att: Attachment) {
    const supabase = createClient()
    const pathMatch = att.url.split('/card-attachments/')
    if (pathMatch[1]) {
      await supabase.storage.from('card-attachments').remove([pathMatch[1]])
    }
    await supabase.from('attachments').delete().eq('id', att.id)
    setAttachments((prev) => prev.filter((a) => a.id !== att.id))
  }

  const isOverdue = dueDate && dueDate < todayStr()

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 pt-16 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-lg shadow-2xl mb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-5">

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              Title
            </label>
            <input
              className="w-full text-base font-semibold text-gray-900 border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              Description
            </label>
            <textarea
              className="w-full text-sm text-gray-700 border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={4}
              placeholder="Add a description…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Due date */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              When is this due?
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                min={todayStr()}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {dueDate && (
                <>
                  <span className={`text-sm font-medium ${isOverdue ? 'text-red-500' : 'text-gray-600'}`}>
                    {isOverdue ? '⚠ Overdue' : formatDueDate(dueDate)}
                  </span>
                  <button
                    onClick={() => setDueDate('')}
                    className="text-xs text-gray-400 hover:text-red-500 transition-colors ml-auto"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Attachments */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
              </svg>
              Attachments
            </label>

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-3 mb-3">
                {attachments.map((att) => (
                  <div key={att.id} className="relative group">
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-24 h-20 rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 transition-colors shadow-sm"
                      title={att.name}
                    >
                      <AttachmentThumbnail att={att} />
                    </a>
                    <button
                      onClick={() => handleDeleteAttachment(att)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-sm font-bold leading-none hidden group-hover:flex items-center justify-center shadow"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center justify-center gap-2 w-full text-sm text-gray-500 border-2 border-dashed border-gray-200 hover:border-blue-400 hover:text-blue-600 px-4 py-3 rounded-xl transition-colors disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17 8 12 3 7 8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                  </svg>
                  Upload a file
                </>
              )}
            </button>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving || !title.trim()}
              className="bg-blue-600 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button
              onClick={onClose}
              className="bg-gray-100 text-gray-700 px-5 py-2 rounded-xl text-sm font-semibold hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}
