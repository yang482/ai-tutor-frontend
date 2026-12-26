import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';

const FADE_IN_MS = 150;
const FADE_OUT_MS = 400;

/**
 * A message floating at the bottom of the page. It fades in when `message` is set and, when
 * it is cleared, keeps showing the last words while it fades out.
 */
export function ParentToast({ message }: { message: string }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(message);

  if (message && message !== shown) {
    setShown(message);
  }

  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: message ? 1 : 0,
      duration: message ? FADE_IN_MS : FADE_OUT_MS,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished && !message) {
        setShown('');
      }
    });
    return () => animation.stop();
  }, [message, opacity]);

  if (!shown) {
    return null;
  }
  return (
    <Animated.View pointerEvents="none" style={[styles.layer, { opacity }]}>
      <Animated.Text accessibilityLiveRegion="polite" role="status" style={styles.toast}>
        {shown}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center' },
  toast: {
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#285846',
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
