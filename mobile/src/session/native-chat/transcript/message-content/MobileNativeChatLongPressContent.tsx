import type { ComponentProps, ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { MESSAGE_TEXT_TEST_ID } from '../../../../platform/text-selection/pressed-text-selection'

// Long-press opens the message's actions: on Android for every message, elsewhere for your own message
// (replies keep native inline selection there). Screen readers reach that menu through the message's own
// "More actions" button (MobileNativeChatMessageMeta), so this stays out of the accessibility tree.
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
    <Pressable
      onLongPress={onLongPress}
      accessible={false}
      style={style}
      testID={MESSAGE_TEXT_TEST_ID}
    >
      {children}
    </Pressable>
  ) : (
    <View style={style}>{children}</View>
  )
}
