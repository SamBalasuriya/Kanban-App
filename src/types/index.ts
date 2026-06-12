export type Board = {
  id: string
  user_id: string
  title: string
  created_at: string
}

export type Column = {
  id: string
  board_id: string
  title: string
  position: number
  color?: string | null
}

export type Card = {
  id: string
  column_id: string
  title: string
  description: string | null
  due_date: string | null
  position: number
  created_at: string
}

export type Attachment = {
  id: string
  card_id: string
  name: string
  url: string
  mime_type: string
  created_at: string
}

export type ColumnWithCards = Column & { cards: Card[] }
