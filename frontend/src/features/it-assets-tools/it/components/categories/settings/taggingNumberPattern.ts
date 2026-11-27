import type { AssetSettingData } from "../types";

export function taggingNumberPattern(settings: AssetSettingData): string {
    return [settings.prefix.trim(), settings.tagSegment === "Tag" ? "Tag" : "", settings.sequenceNumber || "0001"]
        .filter(Boolean)
        .join("-");
}
