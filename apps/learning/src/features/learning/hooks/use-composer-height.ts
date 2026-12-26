import { useEffect, useState } from 'react';
import { PanResponder, Platform } from 'react-native';

const COMPOSER_HEIGHT_KEY = 'aitutor:composer-height';
const DEFAULT_COMPOSER_HEIGHT = 150;
const MIN_COMPOSER_HEIGHT = 128;
const MAX_COMPOSER_HEIGHT = 360;

function getInitialComposerHeight() {
  if (Platform.OS !== 'web') {
    return DEFAULT_COMPOSER_HEIGHT;
  }

  try {
    const savedHeight = Number(globalThis.localStorage?.getItem(COMPOSER_HEIGHT_KEY));
    return Number.isFinite(savedHeight) && savedHeight > 0
      ? Math.min(MAX_COMPOSER_HEIGHT, Math.max(MIN_COMPOSER_HEIGHT, savedHeight))
      : DEFAULT_COMPOSER_HEIGHT;
  } catch {
    return DEFAULT_COMPOSER_HEIGHT;
  }
}

export function useComposerHeight() {
  const [composerHeight, setComposerHeight] = useState(getInitialComposerHeight);

  useEffect(() => {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.setItem(COMPOSER_HEIGHT_KEY, String(composerHeight));
      } catch {
        // 브라우저 저장소를 사용할 수 없는 환경에서는 현재 화면에서만 높이를 유지한다.
      }
    }
  }, [composerHeight]);

  const resizeResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 2,
    onPanResponderMove: (_event, gesture) => {
      setComposerHeight(
        Math.min(MAX_COMPOSER_HEIGHT, Math.max(MIN_COMPOSER_HEIGHT, composerHeight - gesture.dy)),
      );
    },
  });

  return {
    composerHeight,
    resizeHandlers: resizeResponder.panHandlers,
    resetComposerHeight: () => setComposerHeight(DEFAULT_COMPOSER_HEIGHT),
  };
}
