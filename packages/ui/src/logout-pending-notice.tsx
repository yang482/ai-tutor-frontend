import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/** Shown on the login screen while the server has not confirmed the last logout. */
export function LogoutPendingNotice({ onRetry }: { onRetry: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false);

  async function retry() {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <View accessibilityRole="alert" style={styles.notice}>
      <Text style={styles.text}>
        서버에 연결하지 못해 로그아웃을 마치지 못했어요. 여럿이 쓰는 기기라면 연결을 확인하고 다시
        시도해 주세요.
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={retrying}
        onPress={() => void retry()}
        style={styles.button}
      >
        <Text style={styles.buttonText}>{retrying ? '로그아웃 중…' : '로그아웃 다시 시도'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderRadius: 10,
    backgroundColor: '#fbeeee',
    marginBottom: 18,
    padding: 14,
  },
  text: { color: '#a33a3a', fontSize: 14, lineHeight: 20 },
  button: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', marginTop: 4 },
  buttonText: { color: '#39705d', fontSize: 14, fontWeight: '700' },
});
