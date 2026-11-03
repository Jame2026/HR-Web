import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import type { MyEmployee, DirectReport } from "../types";
import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";

interface ProfileDataResponse {
  employee: MyEmployee | null;
  manager: string | null;
  directReports: DirectReport[];
}

export function useProfileData() {
  const { user } = useAuth();
  const { role, loading: roleLoading, can, isSuperAdmin } = usePermissions();

  const [displayName, setDisplayName] = useState(
    (user?.user_metadata?.display_name as string) || ""
  );
  const [employee, setEmployee] = useState<MyEmployee | null>(null);
  const [employeeLoading, setEmployeeLoading] = useState(true);
  const [managerName, setManagerName] = useState<string | null>(null);
  const [directReports, setDirectReports] = useState<DirectReport[]>([]);
  const [phone, setPhone] = useState("");

  useEffect(() => {
    let active = true;
    if (!user?.email) {
      setEmployee(null);
      setManagerName(null);
      setDirectReports([]);
      setEmployeeLoading(false);
      return () => { active = false; };
    }

    setEmployeeLoading(true);
    const loadProfile = async () => {
      try {
        const data = await api.get<ProfileDataResponse>("/employees/me/profile-data");
        if (!active) return;

        const profile = data.employee;
        setEmployee(profile);
        setPhone(profile?.phone || (
          isPhoneSyntheticEmail(user.email)
            ? formatDisplayPhone(syntheticEmailToPhone(user.email))
            : ""
        ));
        setManagerName(data.manager);
        setDirectReports(data.directReports);

        if (profile?.first_name || profile?.last_name) {
          setDisplayName(formatKhmerFullName(profile));
        }
      } catch (error) {
        console.error("Failed to load employee profile:", error);
        if (active) {
          setEmployee(null);
          setManagerName(null);
          setDirectReports([]);
        }
      } finally {
        if (active) setEmployeeLoading(false);
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, [user?.email, user?.id]);

  return {
    user,
    role,
    roleLoading,
    can,
    isSuperAdmin,
    displayName,
    setDisplayName,
    employee,
    setEmployee,
    employeeLoading,
    managerName,
    directReports,
    phone,
    setPhone,
  };
}
