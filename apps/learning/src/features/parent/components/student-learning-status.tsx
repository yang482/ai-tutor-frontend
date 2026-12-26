import { StyleSheet, Text, View } from 'react-native';

/** The student's status line: a green dot while something is in progress. */
export function StudentLearningStatus({
  status,
  isLearning,
}: {
  status: string;
  isLearning: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={[styles.dot, isLearning && styles.learningDot]} />
      <Text style={[styles.text, isLearning && styles.learningText]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#b5c0ba' },
  learningDot: { backgroundColor: '#39705d' },
  text: { color: '#68756f', fontSize: 13 },
  learningText: { color: '#285846', fontWeight: '700' },
});
