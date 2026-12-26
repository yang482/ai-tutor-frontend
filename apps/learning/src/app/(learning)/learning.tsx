import { RequireAccount } from '@/features/auth/require-account';
import { LearningHomeScreen } from '@/features/learning/screens/learning-home-screen';

export default function LearningRoute() {
  return (
    <RequireAccount role="STUDENT">
      <LearningHomeScreen />
    </RequireAccount>
  );
}
