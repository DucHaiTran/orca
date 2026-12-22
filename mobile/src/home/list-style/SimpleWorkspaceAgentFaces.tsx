import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { AgentType } from '../../../../src/shared/agent-status/contracts/agent-status-types'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'

const MAX_FACES = 3

/** Each kind of agent a workspace has had, stacked at a Simple row's right edge. */
export function SimpleWorkspaceAgentFaces(props: {
  agents: readonly { paneKey: string; agentType: AgentType; codeMode?: boolean }[]
  /** The row's own background, so a stacked mark covers the one under it. */
  surface: StyleProp<ViewStyle>
}) {
  const styles = useThemedStyles(stylesSheet)
  const more = props.agents.length - MAX_FACES
  return (
    <View style={styles.faces}>
      {props.agents.slice(0, MAX_FACES).map((agent, index) => (
        <View
          key={agent.paneKey}
          style={[styles.face, props.surface, index > 0 && styles.faceStacked]}
        >
          <View style={styles.toned}>
            <MobileAgentIcon agentId={agent.agentType} size={14} codeMode={agent.codeMode} />
          </View>
        </View>
      ))}
      {more > 0 ? <Text style={styles.more}>+{more}</Text> : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  faces: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  face: {
    width: 16,
    height: 16,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.groupedPage
  },
  faceStacked: { marginLeft: -3 },
  more: { ...type.meta, marginLeft: 4, color: colors.textMuted },
  // Brand colour, toned down so a column of marks doesn't shout.
  toned: { opacity: 0.55 }
}))
