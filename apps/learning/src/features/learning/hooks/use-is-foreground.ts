import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Whether the app, or the browser tab, is in front of the user. */
export function useIsForeground() {
  const [isForeground, setIsForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setIsForeground(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  return isForeground;
}
