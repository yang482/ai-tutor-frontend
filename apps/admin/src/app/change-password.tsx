import { AuthLoadingScreen } from '@ai-tutor/ui';
import { Redirect } from 'expo-router';

import { useAuth } from '@/features/auth/auth-context';
import { ChangePasswordScreen } from '@/features/auth/screens/change-password-screen';

export default function AdminChangePasswordRoute() {
  const { status } = useAuth();
  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }
  if (status === 'unauthenticated') {
    return <Redirect href="/" />;
  }
  return <ChangePasswordScreen />;
}
