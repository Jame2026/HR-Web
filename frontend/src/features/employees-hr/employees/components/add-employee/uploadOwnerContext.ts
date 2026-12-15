import { createContext, useContext } from "react";

/**
 * The employee whose files the employee form is uploading: their ID when editing,
 * null for a new employee (the server files those uploads under "pending").
 */
export const EmployeeUploadOwnerContext = createContext<string | null>(null);

export function useEmployeeUploadOwner(): string | null {
  return useContext(EmployeeUploadOwnerContext);
}
