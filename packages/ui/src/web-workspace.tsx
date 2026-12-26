import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

export function WebWorkspaceHeader({ title, actions }: { title: string; actions: ReactNode }) {
  return (
    <View role="banner" style={styles.header}>
      <View style={styles.identity}>
        <Text style={styles.brand}>AI 튜터</Text>
        <Text style={styles.title}>{title}</Text>
      </View>
      <View style={styles.actions}>{actions}</View>
    </View>
  );
}

/** Below this width the workspace stacks its columns, and screens move one at a time. */
export const WEB_WORKSPACE_COMPACT_WIDTH = 720;

export function useWebWorkspaceCompact() {
  return useWindowDimensions().width < WEB_WORKSPACE_COMPACT_WIDTH;
}

export function WebWorkspaceColumns({
  sidebar,
  children,
  compactHideSidebar = false,
  scrollMain = true,
}: {
  sidebar: ReactNode;
  compactHideSidebar?: boolean;
  /** Turn off for content that scrolls on its own, such as a chat with a composer. */
  scrollMain?: boolean;
  children: ReactNode;
}) {
  const compact = useWebWorkspaceCompact();

  return (
    <View style={[styles.columns, compact && styles.stacked]}>
      <ScrollView
        role="complementary"
        keyboardShouldPersistTaps="handled"
        style={
          compact ? [styles.stackedSidebar, compactHideSidebar && styles.hidden] : styles.sidebar
        }
        contentContainerStyle={styles.sidebarContent}
      >
        {sidebar}
      </ScrollView>
      {scrollMain ? (
        <ScrollView
          role="main"
          keyboardShouldPersistTaps="handled"
          style={styles.main}
          contentContainerStyle={styles.mainContent}
        >
          {children}
        </ScrollView>
      ) : (
        <View role="main" style={styles.main}>
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 64,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 16,
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#ccd5d0',
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { color: '#39705d', fontSize: 18, fontWeight: '800' },
  title: { color: '#596660', fontSize: 14, fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12 },
  columns: { flex: 1, flexDirection: 'row' },
  stacked: { flexDirection: 'column' },
  sidebar: {
    width: 280,
    flexGrow: 0,
    backgroundColor: '#f0f4f1',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: '#ccd5d0',
  },
  stackedSidebar: {
    backgroundColor: '#f0f4f1',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#ccd5d0',
    maxHeight: '45%',
    flexGrow: 0,
  },
  hidden: { display: 'none' },
  sidebarContent: { padding: 16 },
  main: { flex: 1, minWidth: 0 },
  mainContent: { padding: 20 },
});
