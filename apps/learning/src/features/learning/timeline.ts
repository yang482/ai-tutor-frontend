import type { ChatMessage } from '@ai-tutor/domain';
import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

/** History pages, newest page first; each page is ordered oldest to newest. */
export type HistoryData = InfiniteData<ChatMessage[], number | null>;

/**
 * Merges saved timeline items into cached history by `messageId`.
 * Known items are replaced in place; new ones are added to the newest page in ID order,
 * so the same message from a mutation response and a live update is shown once.
 */
export async function mergeHistoryItems(
  queryClient: QueryClient,
  key: QueryKey,
  items: ChatMessage[],
) {
  if (items.length === 0) {
    return;
  }
  await queryClient.cancelQueries({ queryKey: key, exact: true });
  queryClient.setQueryData<HistoryData>(key, (current) => {
    if (!current) {
      return current;
    }
    const updates = new Map(items.map((item) => [item.messageId, item]));
    const pages = current.pages.map((page) =>
      page.map((item) => {
        const updated = updates.get(item.messageId);
        updates.delete(item.messageId);
        return updated ?? item;
      }),
    );
    const newest = pages[0] ?? [];
    // Items older than the newest loaded page belong to pages that are not loaded or
    // already hold them; only add what falls inside the newest page's range.
    const oldestShown = current.pages.length > 1 ? (newest[0]?.messageId ?? 0) : 0;
    const added = [...updates.values()].filter((item) => item.messageId >= oldestShown);
    if (added.length > 0) {
      pages[0] = [...newest, ...added].sort((left, right) => left.messageId - right.messageId);
    }
    return { ...current, pages };
  });
}

/** Flattens history pages into one list, oldest first. */
export function timelineMessages(data: InfiniteData<ChatMessage[], unknown> | undefined) {
  return data ? [...data.pages].reverse().flat() : [];
}

/** The latest item that is part of the student–tutor exchange (parent notes are skipped). */
export function lastExchangeMessage(messages: ChatMessage[]) {
  return messages.findLast((item) => item.type !== 'PARENT_MESSAGE');
}
