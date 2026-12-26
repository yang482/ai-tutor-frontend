import { createAdminSubjectApi, type AdminSubject } from '@ai-tutor/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-context';
import { adminApiBaseUrl } from '@/shared/config';

const api = createAdminSubjectApi({ baseUrl: adminApiBaseUrl, web: true });

const subjectKeys = {
  list: ['admin', 'subjects'] as const,
};

type SaveSubjectInput =
  | { subject: AdminSubject; changes?: never }
  | { subjectCode: string; changes: Partial<Omit<AdminSubject, 'subjectCode'>> };

export function useSubjects() {
  const { status, withAccessToken } = useAuth();

  return useQuery({
    queryKey: subjectKeys.list,
    queryFn: () => withAccessToken(api.list),
    enabled: status === 'authenticated',
    select: (subjects) =>
      [...subjects].sort(
        (left, right) =>
          left.displayOrder - right.displayOrder ||
          left.subjectCode.localeCompare(right.subjectCode),
      ),
  });
}

export function useSaveSubject() {
  const { withAccessToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveSubjectInput) =>
      withAccessToken((token) =>
        'subject' in input
          ? api.create(token, input.subject)
          : api.update(token, input.subjectCode, input.changes),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subjectKeys.list }),
  });
}
