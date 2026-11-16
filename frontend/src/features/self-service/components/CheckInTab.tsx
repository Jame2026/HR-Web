import { useCheckInData, type CheckInDataReturn } from "../hooks/useCheckInData";
import { MonthStatsCard } from "./checkin/MonthStatsCard";
import { Last7DaysCard } from "./checkin/Last7DaysCard";
import { AttendanceHistoryCard } from "./checkin/AttendanceHistoryCard";
import { fmtHM } from "../selfServiceUtils";

interface Props {
  employeeId: string;
  employeeName: string;
  autoStart?: boolean;
  autoCheckOut?: boolean;
  checkInData?: CheckInDataReturn;
}

export default function CheckInTab(props: Props) {
  if (props.checkInData) {
    return <CheckInTabContent d={props.checkInData} />;
  }
  return <CheckInTabWithHook {...props} />;
}

function CheckInTabWithHook({ employeeId, employeeName, autoStart, autoCheckOut }: Props) {
  const d = useCheckInData({ employeeId, employeeName, autoStart, autoCheckOut });
  return <CheckInTabContent d={d} />;
}

function CheckInTabContent({ d }: { d: CheckInDataReturn }) {
  if (d.loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const today = d.past7Days[0] || new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Rolling 30-day statistics */}
      <MonthStatsCard
        recordsCount={d.records.length}
        presentCount={d.presentCount}
        daysWithHours={d.daysWithHours}
        punctuality={d.punctuality}
        onTimeCount={d.presentCount - d.lateCount}
        lateCount={d.lateCount}
        earlyLeaveCount={d.earlyLeaveCount}
        absentCount={d.absentCount}
        totalHours={d.totalHours}
        totalHoursFormatted={d.totalHoursFormatted}
        avgHours={d.avgHours}
        scheduleSettings={d.scheduleSettings}
      />

      {/* Last 7 Days Overview */}
      <Last7DaysCard
        last7Days={d.past7Days}
        records={d.records}
        today={today}
        scheduleSettings={d.scheduleSettings}
        fmtHM={fmtHM}
      />

      {/* Daily records use the same rolling 30-day dataset as the summaries. */}
      <AttendanceHistoryCard
        records={d.records}
        totalHours={d.totalHours}
        totalHoursFormatted={d.totalHoursFormatted}
        scheduleSettings={d.scheduleSettings}
      />
    </div>
  );
}
