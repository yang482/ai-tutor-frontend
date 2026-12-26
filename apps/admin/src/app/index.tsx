import { AuthLoadingScreen } from '@ai-tutor/ui';

import { useAuth } from '@/features/auth/auth-context';
import { AdminHomeScreen } from '@/features/auth/screens/admin-home-screen';
import { LoginScreen } from '@/features/auth/screens/login-screen';

export default function AdminRoute() {
  const { status } = useAuth();
  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }
  return status === 'authenticated' ? <AdminHomeScreen /> : <LoginScreen />;
}
