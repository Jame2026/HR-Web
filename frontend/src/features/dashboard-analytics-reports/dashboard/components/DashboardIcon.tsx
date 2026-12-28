import print from "@fluentui/svg-icons/icons/print_20_regular.svg?url";
import document_pdf from "@fluentui/svg-icons/icons/document_pdf_20_regular.svg?url";
import document_table from "@fluentui/svg-icons/icons/document_table_20_regular.svg?url";
import person_available from "@fluentui/svg-icons/icons/person_available_20_regular.svg?url";
import clipboard_task from "@fluentui/svg-icons/icons/clipboard_task_20_regular.svg?url";
import money from "@fluentui/svg-icons/icons/money_20_regular.svg?url";
import arrow_sync from "@fluentui/svg-icons/icons/arrow_sync_20_regular.svg?url";
import chevron_up from "@fluentui/svg-icons/icons/chevron_up_20_regular.svg?url";
import calendar_cancel from "@fluentui/svg-icons/icons/calendar_cancel_20_regular.svg?url";
import building from "@fluentui/svg-icons/icons/building_20_regular.svg?url";
import person_add from "@fluentui/svg-icons/icons/person_add_20_regular.svg?url";
import people_team from "@fluentui/svg-icons/icons/people_team_20_regular.svg?url";
import wallet from "@fluentui/svg-icons/icons/wallet_20_regular.svg?url";
import organization from "@fluentui/svg-icons/icons/organization_20_regular.svg?url";
import arrow_download from "@fluentui/svg-icons/icons/arrow_download_20_regular.svg?url";
import calendar_add from "@fluentui/svg-icons/icons/calendar_add_20_regular.svg?url";
import briefcase from "@fluentui/svg-icons/icons/briefcase_20_regular.svg?url";
import shield_checkmark from "@fluentui/svg-icons/icons/shield_checkmark_20_regular.svg?url";
import arrow_clockwise from "@fluentui/svg-icons/icons/arrow_clockwise_20_regular.svg?url";
import chevron_down from "@fluentui/svg-icons/icons/chevron_down_20_regular.svg?url";

const icons = { print, document_pdf, document_table, person_available, clipboard_task, money, arrow_sync, chevron_up, calendar_cancel, building, person_add, people_team, wallet, organization, arrow_download, calendar_add, briefcase, shield_checkmark, arrow_clockwise, chevron_down };
export type IconName = keyof typeof icons;

export function DashboardIcon({ name }: Readonly<{ name: IconName }>) {
  const mask = `url("${icons[name]}") center / contain no-repeat`;
  return <span className="hr-icon" aria-hidden="true" style={{ mask, WebkitMask: mask }} />;
}
