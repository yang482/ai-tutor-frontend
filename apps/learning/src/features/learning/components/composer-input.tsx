import type { ComponentPropsWithRef } from 'react';
import { Platform, TextInput } from 'react-native';

type ComposerInputProps = Omit<
  ComponentPropsWithRef<typeof TextInput>,
  'onKeyPress' | 'onSubmitEditing'
> & {
  onSubmit: () => void;
};

export function ComposerInput({ onSubmit, ...props }: ComposerInputProps) {
  if (Platform.OS !== 'web') {
    return <TextInput {...props} onSubmitEditing={onSubmit} />;
  }

  return (
    <TextInput
      {...props}
      onKeyPress={(event) => {
        const keyEvent = event.nativeEvent as unknown as Pick<
          KeyboardEvent,
          'key' | 'shiftKey' | 'isComposing' | 'keyCode'
        >;
        if (
          keyEvent.key === 'Enter' &&
          !keyEvent.shiftKey &&
          !keyEvent.isComposing &&
          keyEvent.keyCode !== 229
        ) {
          event.preventDefault();
          onSubmit();
        }
      }}
    />
  );
}
