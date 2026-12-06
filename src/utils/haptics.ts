import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function triggerTapHaptic(): void {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }
}

export function triggerSelectionHaptic(): void {
  if (Platform.OS !== 'web') {
    void Haptics.selectionAsync().catch(() => undefined);
  }
}
