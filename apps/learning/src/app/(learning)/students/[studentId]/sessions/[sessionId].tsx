import { RequireAccount } from '@/features/auth/require-account';
import { ParentSessionScreen } from '@/features/parent/screens/parent-session-screen';

export default function ParentSessionRoute() {
  return (
    <RequireAccount role="PARENT">
      <ParentSessionScreen />
    </RequireAccount>
  );
}
