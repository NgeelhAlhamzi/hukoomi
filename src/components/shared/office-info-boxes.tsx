'use client'

import { BadgeCheck, Database, Settings2 } from 'lucide-react'

/**
 * Two required info boxes shown at the bottom of every office page:
 * - Green box: "معلومة مؤكدة من مصدر رسمي"
 * - Yellow box: "بيانات تجريبية للعرض ..."
 * (Section 4 requirement)
 */
export function OfficeInfoBoxes({ confirmed }: { confirmed?: boolean }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
      <div className="bg-green-50 border border-green-300 rounded-lg p-3 flex items-start gap-2">
        <BadgeCheck className="size-5 text-green-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-green-800">معلومة مؤكدة من مصدر رسمي</p>
          <p className="text-[11px] text-green-700 mt-0.5 leading-relaxed">
            {confirmed
              ? 'هذه البيانات مؤكدة من مصادر رسمية (وكالة الأنباء اليمنية سبأنت).'
              : 'البيانات المؤكدة تظهر بعلامة "مؤكد". بيانات هذا المكتب قيد التأكيد.'}
          </p>
        </div>
      </div>
      <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 flex items-start gap-2">
        <Database className="size-5 text-yellow-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-yellow-800">بيانات تجريبية للعرض</p>
          <p className="text-[11px] text-yellow-700 mt-0.5 leading-relaxed flex items-center gap-1">
            <Settings2 className="size-3" />
            العناوين والأرقام والأسعار يتم تحديثها من المكاتب الرسمية قبل التسليم للعميل، والأدمن العام يقدر يعدّلها من لوحته بدون مبرمج
          </p>
        </div>
      </div>
    </div>
  )
}
