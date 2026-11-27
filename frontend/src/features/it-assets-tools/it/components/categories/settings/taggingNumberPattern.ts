import type { AssetSettingData } from "../types";

export function taggingNumberPattern(settings: AssetSettingData, categoryCode = "Tag"): string {
    const stem =
        [settings.prefix.trim(), settings.tagSegment === "Tag" ? categoryCode.trim() : ""].filter(Boolean).join("-") ||
        "AST";
    return `${stem}-${settings.sequenceNumber || "0001"}`;
}
