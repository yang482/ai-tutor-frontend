import type { AccountRole } from '@ai-tutor/api';
import { AuthLoadingScreen } from '@ai-tutor/ui';
import { Redirect } from 'expo-router';
import { type PropsWithChildren } from 'react';

import { useAuth } from './auth-context';

export function RequireAccount({ children, role }: PropsWithChildren<{ role?: AccountRole }>) {
  const { status, profile, home } = useAuth();
  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }
  if (!profile || status !== 'authenticated') {
    return <Redirect href="/" />;
  }
  if (role && profile.role !== role) {
    return <Redirect href={home} />;
  }
  return <>{children}</>;
}
