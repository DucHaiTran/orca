import type { ComponentProps, ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { READABLE_TEXT_PROPS } from '../../../../platform/text-selection/pressed-text-selection'

// A message's own text: holding it selects it. Only native Android, whose text can't select in place, gets
// `onLongPress` and opens the message's actions instead.
export function MobileNativeChatLongPressContent({
  onLongPress,
  style,
  children
}: {
  onLongPress?: () => void
  style: ComponentProps<typeof View>['style']
  children: ReactNode
}): React.JSX.Element {
  return onLongPress ? (
    // Not one accessible element: screen readers keep reaching the text and controls inside, such as an
    // attached image's button.
    <Pressable onLongPress={onLongPress} accessible={false} style={style}>
      {children}
    </Pressable>
  ) : (
    <View style={style} {...READABLE_TEXT_PROPS}>
      {children}
    </View>
  )
}
