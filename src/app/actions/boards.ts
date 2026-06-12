'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createBoard(_: unknown, formData: FormData) {
  const supabase = await createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) redirect('/login')
  const user = session.user

  const title = (formData.get('title') as string).trim()
  if (!title) return { error: 'Title is required' }

  const { error } = await supabase.from('boards').insert({ title, user_id: user.id })
  if (error) return { error: error.message }

  revalidatePath('/')
  return { success: true }
}

export async function deleteBoard(boardId: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('boards').delete().eq('id', boardId)
  if (error) return { error: error.message }
  revalidatePath('/')
  redirect('/')
}
