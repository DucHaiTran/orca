import { useState, type ComponentProps } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { NAV_BAR_HEIGHT } from '../../components/nav-bar/NavBar'
import { TransientToast } from '../../components/feedback/TransientToast'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { shellFillInLabel, type ShellFillIn } from './shell-fill-ins'
import { ShellAttachmentControls } from './ShellAttachmentControls'
import { ShellFillInSheet } from './ShellFillInSheet'
import { ShellRecentButton } from './ShellRecentButton'
import type { ShellAttachments } from './use-shell-attachments'
import { useShellRecordsRecentChat } from './use-shell-records-recent-chat'
import { useShellFillInNotice } from './use-shell-fill-in-notice'

/** What the shell draws over a painted page. */
export function ShellPageControls({
  hidden,
  ...props
}: Omit<Controls, 'recordedChat'> & { hidden: boolean }) {
  // Whatever is drawn, Recent keeps the chats this page shows.
  const recordedChat = useShellRecordsRecentChat(props.hostId, props.pathname)
  return hidden ? null : <Controls {...props} recordedChat={recordedChat} />
}

type Controls = {
  hostId: string
  /** The page's own build. */
  build: string
  recent: boolean
  /** The app noted this chat in Recent, as it does for every page. */
  recordedChat: boolean
  attachments: ShellAttachments
} & Omit<ComponentProps<typeof ShellRecentButton>, 'onExplainFillIn'>

function Controls({ hostId, build, recent, recordedChat, attachments, ...bar }: Controls) {
  const t = useMobileTranslation()
  const { fontScale } = useWindowDimensions()
  const [explaining, setExplaining] = useState(false)
  const explain = () => setExplaining(true)
  const { slot } = bar.bar
  const images = attachments.shown.count
  const seen: ShellFillIn[] = [
    ...(recent && slot.kind === 'at'
      ? ([
          'recentButton',
          ...(slot.moved > 0 ? (['movedButtons'] as const) : []),
          ...(recordedChat ? (['chatHistory'] as const) : [])
        ] as const)
      : []),
    ...(images > 0 ? (['imageRemove'] as const) : []),
    ...(images > 1 ? (['imageCount', 'imageSwipe'] as const) : [])
  ]
  const told = useShellFillInNotice({
    hostId,
    build,
    pageHasOwn: slot.kind === 'own' && images === 0,
    seen
  })
  return (
    <>
      {recent ? <ShellRecentButton {...bar} onExplainFillIn={explain} /> : null}
      <ShellAttachmentControls
        insets={bar.insets}
        attachments={attachments}
        onExplainFillIn={explain}
      />
      {/* Hangs under the bar, clear of its buttons, the composer and Remove. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: bar.insets.top + NAV_BAR_HEIGHT,
          left: bar.insets.left,
          right: bar.insets.right,
          height: NOTICE_BAND * Math.max(1, fontScale)
        }}
      >
        <TransientToast
          message={
            told
              ? t(
                  'shellFillIn.notice',
                  'Added by the app for an older or original Orca: {{features}}',
                  { features: told.map((fillIn) => shellFillInLabel(fillIn, t)).join(' · ') }
                )
              : null
          }
          bottomInset={0}
        />
      </View>
      <ShellFillInSheet hostId={hostId} visible={explaining} onClose={() => setExplaining(false)} />
    </>
  )
}

// Two lines of notice; large text wraps to more, which must not climb over the bar.
const NOTICE_BAND = 88
