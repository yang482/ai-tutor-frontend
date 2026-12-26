import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { StudentProfile } from '@ai-tutor/api';
import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { authStyles } from '@/features/auth/auth-styles';

import type { StudentFormRequest } from '../hooks/use-student-forms';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

/** One entry of the menu tree: an icon and a label, indented under its parent. */
function TreeItem({
  icon,
  label,
  accessibilityLabel,
  role = 'button',
  expanded,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  accessibilityLabel: string;
  role?: 'button' | 'link';
  expanded?: boolean;
  disabled: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={role}
      accessibilityState={expanded === undefined ? { disabled } : { disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        styles.treeItem,
        (pressed || hovered) && styles.treeItemActive,
        disabled && authStyles.disabled,
      ]}
    >
      <MaterialIcons color="#39705d" name={icon} size={18} />
      <Text style={styles.treeLabel}>{label}</Text>
      {expanded !== undefined && (
        <MaterialIcons
          color="#68756f"
          name={expanded ? 'expand-less' : 'expand-more'}
          size={18}
          style={styles.treeChevron}
        />
      )}
    </Pressable>
  );
}

/**
 * "학습 과목" and "학습 내역" up front; editing and password reset wait in the "관리" menu.
 * `tree` stacks them under the student as a menu tree, for the web workspace's student list;
 * otherwise they line up as buttons across the card.
 */
export function StudentActions({
  student,
  onHistory,
  openForm,
  disabled = false,
  tree = false,
  manageMenu,
}: {
  student: StudentProfile;
  onHistory(): void;
  openForm(form: StudentFormRequest): void;
  disabled?: boolean;
  tree?: boolean;
  /** Whether "관리" is open and how to flip it, when that should outlive this component. */
  manageMenu?: readonly [boolean, () => void];
}) {
  const [localManaging, setLocalManaging] = useState(false);
  const [managing, toggleManaging] = manageMenu ?? [
    localManaging,
    () => setLocalManaging((current) => !current),
  ];
  const button = [authStyles.secondaryButton, disabled && authStyles.disabled];

  if (tree) {
    return (
      <View style={styles.tree}>
        <TreeItem
          accessibilityLabel={`${student.nickname} 학습 과목 지정`}
          disabled={disabled}
          icon="menu-book"
          label="학습 과목"
          onPress={() => openForm({ mode: 'subjects', student })}
        />
        <TreeItem
          accessibilityLabel={`${student.nickname} 학습 내역 보기`}
          disabled={disabled}
          icon="history"
          label="학습 내역"
          onPress={onHistory}
          role="link"
        />
        <TreeItem
          accessibilityLabel={`${student.nickname} 관리`}
          disabled={disabled}
          expanded={managing}
          icon="settings"
          label="관리"
          onPress={toggleManaging}
        />
        {managing && (
          <View style={styles.tree}>
            <TreeItem
              accessibilityLabel={`${student.nickname} 정보 수정`}
              disabled={disabled}
              icon="edit"
              label="정보 수정"
              onPress={() => openForm({ mode: 'edit', student })}
            />
            <TreeItem
              accessibilityLabel={`${student.nickname} 비밀번호 재설정`}
              disabled={disabled}
              icon="lock-reset"
              label="비밀번호 재설정"
              onPress={() => openForm({ mode: 'reset', student })}
            />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.actions}>
      <Pressable
        accessibilityLabel={`${student.nickname} 학습 과목 지정`}
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => openForm({ mode: 'subjects', student })}
        style={button}
      >
        <Text style={authStyles.secondaryButtonText}>학습 과목</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`${student.nickname} 학습 내역 보기`}
        accessibilityRole="link"
        disabled={disabled}
        onPress={onHistory}
        style={button}
      >
        <Text style={authStyles.secondaryButtonText}>학습 내역</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`${student.nickname} 관리`}
        accessibilityRole="button"
        accessibilityState={{ expanded: managing }}
        disabled={disabled}
        onPress={toggleManaging}
        style={button}
      >
        <Text style={authStyles.secondaryButtonText}>관리 {managing ? '▴' : '▾'}</Text>
      </Pressable>
      {managing && (
        <View style={styles.menu}>
          <Pressable
            accessibilityLabel={`${student.nickname} 정보 수정`}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => openForm({ mode: 'edit', student })}
            style={button}
          >
            <Text style={authStyles.secondaryButtonText}>정보 수정</Text>
          </Pressable>
          <Pressable
            accessibilityLabel={`${student.nickname} 비밀번호 재설정`}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => openForm({ mode: 'reset', student })}
            style={button}
          >
            <Text style={authStyles.secondaryButtonText}>비밀번호 재설정</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 },
  tree: {
    marginTop: 8,
    marginLeft: 6,
    paddingLeft: 8,
    borderLeftWidth: 1,
    borderColor: '#b5c0ba',
  },
  treeItem: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  treeItemActive: { backgroundColor: '#e3ece6' },
  treeLabel: { color: '#285846', fontSize: 14, fontWeight: '600' },
  treeChevron: { marginLeft: 'auto' },
  menu: {
    flexBasis: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 20,
    borderRadius: 10,
    backgroundColor: '#f0f4f1',
    paddingHorizontal: 12,
  },
});
