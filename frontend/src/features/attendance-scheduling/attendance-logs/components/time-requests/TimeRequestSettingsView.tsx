import { TimeRequestApprovalFlow } from "./TimeRequestApprovalFlow";
import { TimeRequestHrReviewerSetting } from "./TimeRequestHrReviewerSetting";
import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import type { Employee } from "../../types";

const tabClass = "h-auto rounded-none border-b-2 border-transparent px-0 pb-3 pt-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none";

export function TimeRequestSettingsView({ onBack, employees }: { onBack: () => void; employees: Employee[] }) {
  const $ui = useUiText();
  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-5">
      {!editing && <header className="flex items-center justify-between gap-3 border-b border-border pb-4">
        <h1 className="text-xl font-normal">{$ui("Time Request Settings")}</h1>
        <Button variant="outline" onClick={onBack}><i className="ri-arrow-left-line" aria-hidden="true" />{$ui("Back")}</Button>
      </header>}
      <Tabs defaultValue="approval-flow">
        {!editing && <TabsList aria-label={$ui("Time Request Settings")} className="flex h-auto w-full justify-start gap-7 rounded-none border-b border-border bg-transparent p-0">
          <TabsTrigger value="approval-flow" className={tabClass}>{$ui("Approval Flow")}</TabsTrigger>
          <TabsTrigger value="settings" className={tabClass}>{$ui("Settings")}</TabsTrigger>
        </TabsList>}
        <TabsContent value="approval-flow" className={editing ? "mt-0" : "mt-5"}>
          <TimeRequestApprovalFlow employees={employees} onEditorChange={setEditing} />
        </TabsContent>
        <TabsContent value="settings" className="mt-5">
          <section aria-labelledby="time-request-general-heading" className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <h2 id="time-request-general-heading" className="flex items-center gap-2 font-semibold">
              <i className="ri-settings-3-line text-primary" aria-hidden="true" />
              {$ui("General System Configurations")}
            </h2>
            <div className="mt-4 text-xs">
              <TimeRequestHrReviewerSetting employees={employees} />
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
