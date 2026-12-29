import { usePermissions } from "@/features/auth";
import { useRecycleBinData } from "./useRecycleBinData";
import { useRecycleBinMutations } from "./useRecycleBinMutations";

export function useRecycleBin() {
  const { isAdmin, isBranchAdmin } = usePermissions();
  const canControl = isAdmin || isBranchAdmin;
  const { removeItems, ...data } = useRecycleBinData();
  const mutations = useRecycleBinMutations({
    isAdmin: canControl,
    removeItems,
  });

  return { isAdmin: canControl, ...data, ...mutations };
}
