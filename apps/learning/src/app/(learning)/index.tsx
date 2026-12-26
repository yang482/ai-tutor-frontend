import { AuthLoadingScreen } from '@ai-tutor/ui';

import { useAuth } from '@/features/auth/auth-context';
import { LoginScreen } from '@/features/auth/screens/login-screen';

export default function IndexRoute() {
  const { status } = useAuth();
  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }
  return <LoginScreen />;
}
