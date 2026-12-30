import { useCourseMutations } from "./useCourseMutations";
import { useEnrollmentMutations } from "./useEnrollmentMutations";

interface UseTrainingMutationsProps {
  actorName: string;
  canManage: boolean;
  effectiveBranchId: string | null;
  userBranchId: string | null;
  fetchData: () => Promise<void>;
}

export function useTrainingMutations({ canManage, fetchData, ...actor }: UseTrainingMutationsProps) {
  const courseMutations = useCourseMutations({ ...actor, canManage, fetchData });
  const enrollmentMutations = useEnrollmentMutations({ canManage, fetchData });

  return { ...courseMutations, ...enrollmentMutations };
}
