/**
 * Compatibility entry point for app-wide branch selection consumers.
 * The provider implementation and branch data ownership live in
 * `features/organization/context`.
 */
/* eslint-disable react-refresh/only-export-components */
export {
  BranchProvider,
  useBranch,
  useBranchScope,
  type BranchInfo,
  type BranchContextType,
} from "@/features/organization";
