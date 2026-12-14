import type { MissionRecord } from "@/features/missions";

export type { MissionRecord };

export interface MediaItemNormalized {
  url: string;
  name?: string;
  type: "image" | "video" | "file";
  mimeType?: string | null;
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
  onOpenLightbox?: (url: string, type: "image" | "video") => void;
}

