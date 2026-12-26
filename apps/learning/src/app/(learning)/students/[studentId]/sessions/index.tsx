import { RequireAccount } from '@/features/auth/require-account';
import { StudentSessionsScreen } from '@/features/parent/screens/student-sessions-screen';

export default function StudentSessionsRoute() {
  return (
    <RequireAccount role="PARENT">
      <StudentSessionsScreen />
    </RequireAccount>
  );
}
