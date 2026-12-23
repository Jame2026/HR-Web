import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { recordTable } from "@/shared/api/recordTable";
import { FloatingAlert } from "@/components/alerts";

interface Enrollment {
  id: string;
  status: string;
  created_at: string;
  plan_id: string;
  benefit_plans: {
    name: string;
    type: string;
    provider: string;
    description: string;
    coverage_amount: number;
    employee_contribution: number;
  } | null;
}

interface Props {
  employeeId: string;
}

const TYPE_ICON: Record<string, string> = {
  health: "ri-heart-pulse-line",
  dental: "ri-tooth-line",
  retirement: "ri-safe-line",
  wellness: "ri-mental-health-line",
  commuter: "ri-bus-line",
  parental: "ri-parent-line",
};

const TYPE_COLOR: Record<string, string> = {
  health: "bg-red-50 text-red-600",
  dental: "bg-sky-50 text-sky-600",
  retirement: "bg-emerald-50 text-emerald-600",
  wellness: "bg-violet-50 text-violet-600",
  commuter: "bg-amber-50 text-amber-600",
  parental: "bg-pink-50 text-pink-600",
};

export default function BenefitsTab({ employeeId }: Props) {
  const $ui = useAppUiText();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [allPlans, setAllPlans] = useState<any[]>([]);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<Enrollment | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  const fetchData = async () => {
    if (!employeeId) return;
    setLoading(true);
    const [{ data: enr }, { data: plans }] = await Promise.all([
      recordTable("benefit_enrollments").select("*, benefit_plans(name, type, provider, description, coverage_amount, employee_contribution)").eq("employee_id", employeeId),
      recordTable("benefit_plans").select("*").eq("status", "active"),
    ]);
    setEnrollments(enr || []);
    setAllPlans(plans || []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchData(); }, [employeeId]);

  // Only a currently-enrolled row blocks re-enrolling; a cancelled ("opted
  // out") plan goes back into the available pool.
  const activeEnrollments = enrollments.filter((e) => e.status === "enrolled");
  const enrolledPlanIds = new Set(activeEnrollments.map((e) => e.plan_id));
  const availablePlans = allPlans.filter((p) => !enrolledPlanIds.has(p.id));

  const handleEnroll = async () => {
    if (!selectedPlan) return;
    setEnrolling(true);
    const { error } = await recordTable("benefit_enrollments").insert({ employee_id: employeeId, plan_id: selectedPlan, status: "enrolled" });
    setEnrolling(false);
    if (error) { setToast({ variant: "error", message: "Enrollment failed. Please try again." }); setTimeout(() => setToast(null), 3000); return; }
    setToast({ variant: "success", message: "Successfully enrolled in plan!" });
    setTimeout(() => setToast(null), 3000);
    setShowEnrollModal(false);
    setSelectedPlan("");
    fetchData();
  };

  const handleCancel = async () => {
    if (!confirmCancel) return;
    setCancelingId(confirmCancel.id);
    const { error } = await recordTable("benefit_enrollments").update({ status: "opted_out" }).eq("id", confirmCancel.id);
    setCancelingId(null);
    setConfirmCancel(null);
    if (error) { setToast({ variant: "error", message: "Couldn't cancel enrollment. Please try again." }); setTimeout(() => setToast(null), 3000); return; }
    setToast({ variant: "success", message: "Enrollment cancelled." });
    setTimeout(() => setToast(null), 3000);
    fetchData();
  };

  if (loading) return <div className="flex items-center justify-center h-40"><div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-5">
      {toast && <FloatingAlert variant={toast.variant} message={toast.message} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">{activeEnrollments.length}{" "}{$ui("Active Enrollment")}{activeEnrollments.length !== 1 ? "s" : ""}</p>
          <p className="text-xs text-muted-foreground">{availablePlans.length}{" "}{$ui("plans available to enroll")}</p>
        </div>
        {availablePlans.length > 0 && (
          <button
            onClick={() => setShowEnrollModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:bg-[#1F336A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />{$ui("Enroll in Plan")}</button>
        )}
      </div>

      {/* Enrolled Plans */}
      {activeEnrollments.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 bg-muted rounded-xl text-muted-foreground">
          <i className="ri-heart-pulse-line text-3xl mb-2" />
          <p className="text-sm font-medium">{$ui("Coming Soon")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {activeEnrollments.map((e) => {
            const plan = e.benefit_plans;
            if (!plan) return null;
            const type = plan.type || "health";
            return (
              <div key={e.id} className="bg-white border border-border rounded-xl p-5">
                <div className="flex items-start gap-3 mb-4">
                  <div className={`w-10 h-10 flex items-center justify-center rounded-xl ${TYPE_COLOR[type] || "bg-muted text-muted-foreground"}`}>
                    <i className={`${TYPE_ICON[type] || "ri-shield-check-line"} text-lg`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-foreground leading-tight">{plan.name}</p>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded-full shrink-0 capitalize">{e.status}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{plan.provider}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {plan.coverage_amount != null && (
                    <div className="bg-muted rounded-lg p-3">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">{$ui("Coverage")}</p>
                      <p className="text-sm font-bold text-foreground">${Number(plan.coverage_amount).toLocaleString()}</p>
                    </div>
                  )}
                  {plan.employee_contribution != null && (
                    <div className="bg-muted rounded-lg p-3">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">{$ui("Your Contribution")}</p>
                      <p className="text-sm font-bold text-foreground">${Number(plan.employee_contribution).toLocaleString()}/mo</p>
                    </div>
                  )}
                </div>
                {plan.description && <p className="text-xs text-muted-foreground mt-3 leading-relaxed">{plan.description}</p>}
                <div className="flex items-center justify-between mt-3">
                  <p className="text-[11px] text-muted-foreground">{$ui("Enrolled")}{" "}{new Date(e.created_at).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })}</p>
                  <button
                    onClick={() => setConfirmCancel(e)}
                    className="text-[11px] font-semibold text-red-500 hover:text-red-600 cursor-pointer"
                  >{$ui("Cancel Enrollment")}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Enroll Modal */}
      {showEnrollModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-foreground">{$ui("Enroll in a Benefit Plan")}</h3>
              <button onClick={() => setShowEnrollModal(false)} className="w-8 h-8 flex items-center justify-center hover:bg-accent rounded-lg cursor-pointer">
                <i className="ri-close-line" />
              </button>
            </div>
            <div className="space-y-3 mb-5">
              {availablePlans.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlan(p.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${selectedPlan === p.id ? "border-primary bg-primary/5" : "border-border hover:border-border"}`}
                >
                  <div className={`w-9 h-9 flex items-center justify-center rounded-lg ${TYPE_COLOR[p.type] || "bg-muted text-muted-foreground"}`}>
                    <i className={`${TYPE_ICON[p.type] || "ri-shield-check-line"} text-base`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.provider}</p>
                  </div>
                  {selectedPlan === p.id && <i className="ri-checkbox-circle-fill text-primary" />}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowEnrollModal(false)} className="flex-1 px-4 py-2 border border-border rounded-xl text-sm text-foreground hover:bg-accent cursor-pointer whitespace-nowrap">{$ui("Cancel")}</button>
              <button
                onClick={handleEnroll}
                disabled={!selectedPlan || enrolling}
                className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:bg-[#1F336A] disabled:opacity-50 cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
              >
                {enrolling ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}{$ui("Enroll Now")}</button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation */}
      {confirmCancel && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-base font-bold text-foreground mb-1.5">{$ui("Cancel Enrollment?")}</h3>
            <p className="text-sm text-muted-foreground mb-5">{$ui("You'll be removed from")}<span className="font-semibold text-foreground">{confirmCancel.benefit_plans?.name}</span>{$ui(". You can re-enroll later if the plan is still active.")}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmCancel(null)}
                className="flex-1 px-4 py-2 border border-border rounded-xl text-sm text-foreground hover:bg-accent cursor-pointer whitespace-nowrap"
              >{$ui("Keep Plan")}</button>
              <button
                onClick={handleCancel}
                disabled={cancelingId === confirmCancel.id}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-xl text-sm hover:bg-red-600 disabled:opacity-50 cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
              >
                {cancelingId === confirmCancel.id ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}{$ui("Cancel Enrollment")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}