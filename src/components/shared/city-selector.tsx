'use client'

import { CITIES } from '@/lib/constants'
import { useAppStore } from '@/store/use-app-store'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MapPin } from 'lucide-react'

export function CitySelector({ allowAll = false }: { allowAll?: boolean }) {
  const city = useAppStore((s) => s.city)
  const setCity = useAppStore((s) => s.setCity)
  return (
    <Select value={city} onValueChange={setCity}>
      <SelectTrigger className="w-[130px] sm:w-[140px] h-9 border-primary/30 bg-white">
        <MapPin className="size-4 text-accent shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value="all">كل المدن</SelectItem>}
        {CITIES.map((c) => (
          <SelectItem key={c} value={c}>{c}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
