import { ActivityIndicator, StyleSheet, View } from 'react-native';

export function AuthLoadingScreen() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator
        accessibilityLabel="로그인 상태 확인 중"
        accessibilityRole="progressbar"
        accessibilityState={{ busy: true }}
        color="#39705d"
        size="large"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f8f4',
  },
});
