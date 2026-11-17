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

export function CitySelector() {
  const city = useAppStore((s) => s.city)
  const setCity = useAppStore((s) => s.setCity)
  return (
    <Select value={city} onValueChange={setCity}>
      <SelectTrigger className="w-[140px] h-9 border-primary/30 bg-white">
        <MapPin className="size-4 text-accent" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CITIES.map((c) => (
          <SelectItem key={c} value={c}>{c}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
