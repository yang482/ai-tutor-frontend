import { useWebWorkspaceCompact, WebWorkspaceHeader } from '@ai-tutor/ui';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { learningHomeStyles } from '@/features/learning/screens/learning-home-styles';

import { ParentWorkspace } from './parent-workspace';

/**
 * On a wide web window the parent's screens open inside the workspace, beside the students;
 * narrow windows and the apps move one screen at a time.
 */
export function ParentScreenFrame({
  studentId,
  children,
}: {
  studentId: string;
  children: ReactNode;
}) {
  const compact = useWebWorkspaceCompact();
  if (Platform.OS === 'web' && !compact) {
    return (
      <ParentWorkspace scrollMain={false} studentId={studentId}>
        <View style={learningHomeStyles.page}>{children}</View>
      </ParentWorkspace>
    );
  }
  return (
    <SafeAreaView style={learningHomeStyles.page}>
      {Platform.OS === 'web' && <WebWorkspaceHeader title="학부모" actions={null} />}
      {children}
    </SafeAreaView>
  );
}
