import { Info } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'

export function SessionDetailsMenuItem({ onSelect }: { onSelect: () => void }) {
  const t = useTranslate()
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <Info />
      {t('sessionDetails.open', 'Session details…')}
    </DropdownMenuItem>
  )
}
