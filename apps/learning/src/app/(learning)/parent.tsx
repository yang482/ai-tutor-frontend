import { RequireAccount } from '@/features/auth/require-account';
import { StudentManagementScreen } from '@/features/parent/screens/student-management-screen';

export default function ParentRoute() {
  return (
    <RequireAccount role="PARENT">
      <StudentManagementScreen />
    </RequireAccount>
  );
}
