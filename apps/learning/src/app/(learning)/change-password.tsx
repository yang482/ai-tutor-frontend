import { RequireAccount } from '@/features/auth/require-account';
import { ChangePasswordScreen } from '@/features/auth/screens/change-password-screen';

export default function ChangePasswordRoute() {
  return (
    <RequireAccount>
      <ChangePasswordScreen />
    </RequireAccount>
  );
}
