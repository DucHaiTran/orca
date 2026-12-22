import { StyleSheet } from 'react-native'
import { COMPOSER_CONTROL_SIZE } from '../../../../components/composer-input/composer-input-styles'
import { feedback, radii, spacing, type, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet } from '../../../../theme/themed-styles'
import { KEY_PAD_GAP, KEY_PAD_MARGIN } from './key-pad-geometry'

export const keyPadStylesSheet = themedStyleSheet((colors) => ({
  pad: {
    marginHorizontal: KEY_PAD_MARGIN,
    marginBottom: spacing.xs
  },
  // On a short window the controls sit beside the keys, so the pad is only its two rows tall.
  shortPad: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  pages: {
    flex: 1,
    minWidth: 0
  },
  page: {
    gap: KEY_PAD_GAP
  },
  row: {
    flexDirection: 'row',
    gap: KEY_PAD_GAP
  },
  slot: {
    flex: 1,
    minWidth: 0
  },
  key: {
    width: '100%',
    height: '100%',
    borderRadius: radii.tile,
    backgroundColor: colors.composerControl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.composerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs,
    overflow: 'hidden'
  },
  emptyKey: {
    backgroundColor: 'transparent'
  },
  keyArmed: {
    backgroundColor: colors.accentBlue,
    borderColor: colors.accentBlue
  },
  keyLifted: {
    borderColor: colors.accentBlue,
    opacity: feedback.pressedOpacity
  },
  slotLifted: {
    zIndex: 1
  },
  keyDropTarget: {
    borderColor: colors.accentBlue,
    borderWidth: 2,
    backgroundColor: colors.accentBlue
  },
  pressed: {
    opacity: feedback.pressedOpacity
  },
  disabled: {
    opacity: feedback.disabledOpacity
  },
  keyFaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1
  },
  keyText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    fontFamily: typography.monoFamily
  },
  // Four letters and more: ⌫WORD, PGUP.
  keyTextLong: {
    fontSize: 11
  },
  customKeyText: {
    color: colors.textPrimary,
    fontSize: 11,
    lineHeight: 13,
    textAlign: 'center'
  },
  keyTextArmed: {
    color: colors.onAccent
  },
  // What a hold sends, in the cap's corner.
  holdText: {
    position: 'absolute',
    top: 1,
    right: spacing.xs,
    color: colors.textSecondary,
    fontSize: 9,
    fontFamily: typography.monoFamily
  },
  lockBar: {
    position: 'absolute',
    bottom: spacing.xs,
    width: 12,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.onAccent
  },
  strip: {
    height: COMPOSER_CONTROL_SIZE,
    marginTop: spacing.xxs,
    flexDirection: 'row',
    alignItems: 'center'
  },
  stripMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center'
  },
  stripSpacer: {
    width: 2 * COMPOSER_CONTROL_SIZE
  },
  stripButton: {
    width: COMPOSER_CONTROL_SIZE,
    height: COMPOSER_CONTROL_SIZE,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stripButtonOpen: {
    backgroundColor: colors.composerControl
  },
  sideControls: {
    flexShrink: 0
  },
  sideRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  dots: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    justifyContent: 'center'
  },
  // The dot is small; its press area is not.
  dotHit: {
    width: spacing.xl,
    flexShrink: 1,
    height: COMPOSER_CONTROL_SIZE,
    alignItems: 'center',
    justifyContent: 'center'
  },
  // Under the keys, not beside the buttons.
  shortDots: {
    flex: 0
  },
  shortDotHit: {
    height: spacing.md
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.textMuted,
    opacity: 0.5
  },
  dotCurrent: {
    backgroundColor: colors.accentBlue,
    opacity: 1
  },
  // Dictation or an upload covers what it replaces in place, so the pad never changes size.
  status: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center'
  },
  hidden: {
    opacity: 0
  },
  // The key sheet's chips, six across.
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs / 2
  },
  chipSlot: {
    width: `${100 / 6}%`,
    padding: spacing.xs / 2
  },
  chip: {
    height: 44,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs
  },
  chipCurrent: {
    borderWidth: 2,
    borderColor: colors.accentBlue
  },
  sheetHint: {
    ...type.footnote,
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md
  },
  pageButtons: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  pageButton: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  }
}))
