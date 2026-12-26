import type { ChatMessage } from '@ai-tutor/domain';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { learningHomeStyles as styles } from '../screens/learning-home-styles';
import { MathText } from './math-text';
import { ProblemImage, type ProblemImageSource } from './problem-image';
import { TutorAnswer } from './tutor-answer';

interface MessageBubbleProps {
  item: ChatMessage;
  /** Where the problem photo of this item is loaded from, when it has one. */
  imageSource?: (problemId: string) => ProblemImageSource;
  /** Marks the problem the student is solving now. */
  active?: boolean;
  /**
   * Whose screen this is. On the student's screen the student's messages are on the right;
   * on the parent's screen the parent's are. Messages from others carry their sender's name.
   */
  viewer?: 'student' | 'parent';
  /** Name shown on the student's messages on the parent's screen. */
  studentName?: string;
  children?: ReactNode;
}

/** One timeline item. Unknown item types are shown as plain bubbles. */
export function MessageBubble({
  item,
  imageSource,
  active = false,
  viewer = 'student',
  studentName = '학생',
  children,
}: MessageBubbleProps) {
  const { problemId } = item;
  const isStudent = item.type === 'STUDENT_MESSAGE' || item.type === 'PROBLEM';
  const isParent = item.type === 'PARENT_MESSAGE';
  const isTutor = item.type === 'TUTOR_MESSAGE';
  const parentView = viewer === 'parent';
  // Every sender is labeled except the viewer, whose own messages need none.
  const senderLabel = isTutor
    ? '튜터'
    : parentView
      ? isStudent
        ? studentName
        : undefined
      : isParent
        ? '부모님'
        : undefined;
  return (
    <View
      style={[
        styles.bubble,
        isStudent
          ? [styles.studentBubble, parentView && styles.leftBubble]
          : isParent
            ? [styles.parentBubble, parentView && styles.ownParentBubble]
            : styles.tutorBubble,
        active && styles.activeProblem,
        item.hasImage && styles.photoMessage,
      ]}
    >
      {active && <Text style={styles.state}>현재 풀이 중인 문제</Text>}
      {senderLabel && (
        <Text style={[styles.senderLabel, !isParent && styles.otherSenderLabel]}>
          {senderLabel}
        </Text>
      )}
      {item.hasImage && problemId && imageSource ? (
        <ProblemImage source={imageSource(problemId)} />
      ) : null}
      {item.type === 'TUTOR_MESSAGE' ? (
        <TutorAnswer content={item.content} />
      ) : item.type === 'PROBLEM' ? (
        <MathText style={styles.bubbleText}>{item.content}</MathText>
      ) : (
        <Text style={styles.bubbleText}>{item.content}</Text>
      )}
      {children}
    </View>
  );
}
