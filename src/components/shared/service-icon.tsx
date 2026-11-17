'use client'

import { IdCard, Plane, Car, Store, ShieldAlert, FileText, HelpCircle } from 'lucide-react'

const ICON_MAP: Record<string, typeof FileText> = {
  IdCard,
  Plane,
  Car,
  Store,
  ShieldAlert,
  FileText,
}

export function ServiceIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] || HelpCircle
  return <Icon className={className} />
}
