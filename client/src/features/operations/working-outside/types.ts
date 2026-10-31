import type { MissionRecord } from "../missions/types";

export type { MissionRecord };

export interface MediaItemNormalized {
  url: string;
  name?: string;
  type: "image" | "video";
}

export interface DateSegments {
  weekday: string;
  day: string;
  monthYear: string;
}

export interface OutsideWorkTableViewProps {
  records: MissionRecord[];
  onSelectRecord: (record: MissionRecord) => void;
  onCheckOut?: (record: MissionRecord) => void;
  onDeleteRecord?: (record: MissionRecord) => void;
  canManage?: boolean;
}

export interface OutsideWorkDetailViewProps {
  record: MissionRecord;
  onBack: () => void;
  onCheckOut?: (record: MissionRecord) => void;
  onOpenLightbox?: (url: string, type: "image" | "video") => void;
}

