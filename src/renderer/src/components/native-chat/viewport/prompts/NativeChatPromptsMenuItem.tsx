import { ListOrdered } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'

export function NativeChatPromptsMenuItem({ onSelect }: { onSelect: () => void }) {
  const t = useTranslate()
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <ListOrdered />
      {t('components.native-chat.prompts.open', 'Your prompts…')}
    </DropdownMenuItem>
  )
}
