import { Alert, Platform } from 'react-native';

const DELETE_SESSION_TITLE = '세션을 삭제할까요?';
const DELETE_SESSION_MESSAGE =
  '이 세션의 모든 대화 내용과 학습 기록이 영구적으로 삭제되며, 삭제한 내용은 복구할 수 없어요.';

export const chatKeyboardBehavior = Platform.OS === 'ios' ? 'padding' : undefined;

/** 웹 전용. 모바일 사진 선택은 아직 없으므로 화면에서 버튼을 숨긴다. */
export function pickProblemPhoto(onPick: (photo: Blob, filename: string) => void) {
  const input = globalThis.document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = () => {
    const photo = input.files?.[0];
    if (photo) {
      onPick(photo, photo.name);
    }
  };
  input.click();
}

/** React Native Web's `Alert.alert` does nothing, so the browser shows its own dialog. */
export function showAlert(title: string, message?: string) {
  if (Platform.OS === 'web') {
    globalThis.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function confirmSessionDeletion(): boolean | Promise<boolean> {
  if (Platform.OS === 'web') {
    return globalThis.confirm(`${DELETE_SESSION_TITLE}\n\n${DELETE_SESSION_MESSAGE}`);
  }

  return new Promise<boolean>((resolve) => {
    Alert.alert(
      DELETE_SESSION_TITLE,
      DELETE_SESSION_MESSAGE,
      [
        { text: '취소', style: 'cancel', onPress: () => resolve(false) },
        { text: '삭제', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
