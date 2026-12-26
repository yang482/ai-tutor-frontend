import { StyleSheet, Text } from 'react-native';

/** The number of parent messages the student has not read; nothing when there are none. */
export function UnreadBadge({ count }: { count: number }) {
  if (count === 0) {
    return null;
  }
  return (
    <Text accessibilityLabel={`읽지 않은 부모님 메시지 ${count}개`} style={styles.badge}>
      부모님 {count > 99 ? '99+' : count}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    overflow: 'hidden',
    borderRadius: 10,
    backgroundColor: '#b4540a',
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
});
