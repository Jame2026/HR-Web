import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { MissionStatus } from "../constants";
import { MissionStatusBadge } from "../components/table/MissionStatusBadge";

interface TeamNotice {
  title: string;
  missionType: string;
  leader: string;
  fromDate: string;
  toDate: string;
  fromTime: string | null;
  toTime: string | null;
  team: { name: string; status: MissionStatus }[];
}

export default function MissionTeamNoticePage() {
  const { id } = useParams();
  const $ui = useUiText();
  const [result, setResult] = useState<{ id: string; notice: TeamNotice | null }>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    void api.get<TeamNotice>(`/missions/${encodeURIComponent(id)}/team-notice`)
      .then(notice => { if (active) setResult({ id, notice }); })
      .catch(() => { if (active) setResult({ id, notice: null }); });
    return () => { active = false; };
  }, [id]);

  if (!result || result.id !== id) return <p role="status" className="p-6">{$ui("Loading...")}</p>;
  const { notice } = result;
  if (!notice) return <p role="alert" className="p-6">{$ui("This mission notice is unavailable.")}</p>;
  const dates = notice.fromDate === notice.toDate ? notice.fromDate : `${notice.fromDate} – ${notice.toDate}`;
  const hours = [notice.fromTime, notice.toTime].filter(Boolean).join(" – ");
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <article className="rounded-xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
        <header className="space-y-2">
          <p className="text-sm font-medium text-primary">{$ui("Mission Details")}</p>
          <h1 className="break-words text-2xl font-semibold">{notice.title}</h1>
          <p className="text-sm text-muted-foreground">{$ui("For information only. No approval is required from you.")}</p>
        </header>
        <dl className="my-6 grid gap-4 border-y py-5 text-sm sm:grid-cols-2">
          {[
            [$ui("Mission Leader"), notice.leader],
            [$ui("Mission Type"), notice.missionType],
            [$ui("Schedule"), [dates, hours].filter(Boolean).join(" · ")],
          ].map(([label, value]) => (
            <div key={label} className="last:col-span-full">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="font-semibold">{$ui("Your team")}</h2>
        <ul className="mt-2 divide-y">
          {notice.team.map(({ name, status }, index) => (
            <li key={index} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="break-words">{name}</span>
              {status === MissionStatus.Cancelled ? $ui("Cancelled") : <MissionStatusBadge status={status} />}
            </li>
          ))}
        </ul>
      </article>
    </main>
  );
}
