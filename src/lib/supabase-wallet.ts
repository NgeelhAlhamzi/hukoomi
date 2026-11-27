'use server'

import { createServerClient } from '@/lib/supabase'

// ============================================================
// WALLET API
// ============================================================

export async function getWalletBalance(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('users')
    .select('wallet_balance')
    .eq('id', userId)
    .single()

  if (error) {
    return { balance: 0, error: 'فشل تحميل الرصيد' }
  }

  return { balance: data?.wallet_balance || 0, error: null }
}

export async function getWalletTransactions(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    return { transactions: [], error: 'فشل تحميل المعاملات' }
  }

  return { transactions: data || [], error: null }
}

export async function chargeWallet(userId: string, amount: number) {
  const supabase = createServerClient()

  // Get current balance
  const { data: user } = await supabase
    .from('users')
    .select('wallet_balance')
    .eq('id', userId)
    .single()

  const newBalance = (user?.wallet_balance || 0) + amount

  // Update balance
  const { error: updateError } = await supabase
    .from('users')
    .update({ wallet_balance: newBalance })
    .eq('id', userId)

  if (updateError) {
    return { ok: false, error: 'فشل شحن المحفظة' }
  }

  // Record transaction
  await supabase
    .from('wallet_transactions')
    .insert({
      user_id: userId,
      amount,
      type: 'credit',
      description: 'شحن المحفظة',
    })

  return { ok: true, balance: newBalance }
}

export async function debitWallet(userId: string, amount: number, description: string) {
  const supabase = createServerClient()

  // Get current balance
  const { data: user } = await supabase
    .from('users')
    .select('wallet_balance')
    .eq('id', userId)
    .single()

  const currentBalance = user?.wallet_balance || 0

  if (currentBalance < amount) {
    return { ok: false, error: 'الرصيد غير كافي' }
  }

  const newBalance = currentBalance - amount

  // Update balance
  const { error: updateError } = await supabase
    .from('users')
    .update({ wallet_balance: newBalance })
    .eq('id', userId)

  if (updateError) {
    return { ok: false, error: 'فشل الخصم من المحفظة' }
  }

  // Record transaction
  await supabase
    .from('wallet_transactions')
    .insert({
      user_id: userId,
      amount,
      type: 'debit',
      description,
    })

  return { ok: true, balance: newBalance }
}
