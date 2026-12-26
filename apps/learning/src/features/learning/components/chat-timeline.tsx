import type { ChatMessage } from '@ai-tutor/domain';
import { type ReactElement, type Ref, useImperativeHandle, useRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text } from 'react-native';

import { learningHomeStyles as styles } from '../screens/learning-home-styles';

/** Within this distance of the end, new messages keep the list scrolled to the latest. */
const NEAR_BOTTOM_DISTANCE = 48;

export interface ChatTimelineHandle {
  scrollToLatest: () => void;
}

interface ChatTimelineProps {
  ref?: Ref<ChatTimelineHandle>;
  messages: ChatMessage[];
  /** The history query the messages come from. */
  history: {
    isPending: boolean;
    isError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => Promise<unknown>;
    refetch: () => Promise<unknown>;
  };
  emptyText: string;
  renderMessage: (item: ChatMessage) => ReactElement;
}

/**
 * The conversation on the student's and the parent's screen. It opens at the latest message
 * and follows new ones, unless the reader has scrolled up. Give it a `key` per session.
 */
export function ChatTimeline({
  ref,
  messages,
  history,
  emptyText,
  renderMessage,
}: ChatTimelineProps) {
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const followsLatest = useRef(true);
  const contentHeight = useRef(0);
  const lastOffset = useRef(0);

  const scrollToLatest = () => {
    followsLatest.current = true;
    requestAnimationFrame(() => {
      if (followsLatest.current) {
        listRef.current?.scrollToOffset({ offset: contentHeight.current, animated: false });
      }
    });
  };
  useImperativeHandle(ref, () => ({ scrollToLatest }));

  return (
    <FlatList
      ref={listRef}
      contentContainerStyle={styles.messages}
      data={messages}
      keyExtractor={(item) => String(item.messageId)}
      ListHeaderComponent={
        history.hasNextPage ? (
          <Pressable
            accessibilityRole="button"
            disabled={history.isFetchingNextPage}
            onPress={() => {
              followsLatest.current = false;
              void history.fetchNextPage();
            }}
            style={({ pressed }) => [
              styles.loadEarlierButton,
              history.isFetchingNextPage && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {history.isFetchingNextPage ? (
              <ActivityIndicator color="#39705d" size="small" />
            ) : (
              <Text style={styles.loadEarlierText}>이전 대화 불러오기</Text>
            )}
          </Pressable>
        ) : undefined
      }
      ListEmptyComponent={
        history.isPending ? (
          <ActivityIndicator style={styles.loading} />
        ) : history.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void history.refetch()}>
            <Text accessibilityRole="alert" style={styles.error}>
              대화를 불러오지 못했어요. 다시 시도
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.empty}>{emptyText}</Text>
        )
      }
      maintainVisibleContentPosition={
        history.isFetchingNextPage ? { minIndexForVisible: 0 } : undefined
      }
      scrollEventThrottle={16}
      onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
        const distance = contentSize.height - layoutMeasurement.height - contentOffset.y;
        if (distance <= NEAR_BOTTOM_DISTANCE) {
          followsLatest.current = true;
        } else if (contentOffset.y < lastOffset.current) {
          // Only the reader scrolls up; a list that is still growing keeps its offset.
          followsLatest.current = false;
        }
        lastOffset.current = contentOffset.y;
      }}
      onContentSizeChange={(_width, height) => {
        contentHeight.current = height;
        if (!history.isFetchingNextPage && followsLatest.current && messages.length > 0) {
          scrollToLatest();
        }
      }}
      renderItem={({ item }) => renderMessage(item)}
    />
  );
}
