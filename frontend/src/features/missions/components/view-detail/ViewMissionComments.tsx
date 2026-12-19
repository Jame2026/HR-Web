import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { MissionComment } from "../../types";
import { addMissionComment } from "../../services/missionService";
import { formatRequestedOn } from "../../utils/missionDateUtils";

interface ViewMissionCommentsProps {
  canComment: boolean;
  missionId: string;
  initialComments?: MissionComment[];
  currentUserAvatar?: string;
}

export const ViewMissionComments: React.FC<ViewMissionCommentsProps> = ({
  canComment,
  missionId,
  initialComments = [],
  currentUserAvatar,
}) => {
  const $ui = useAppUiText();
  const [comments, setComments] = useState<MissionComment[]>(initialComments);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;

    try {
      setSubmitting(true);
      const updated = await addMissionComment(missionId, trimmed);
      setComments(updated || []);
      setText("");
    } catch (err) {
      console.error("Failed to add comment:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pt-4 pb-12">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("COMMENTS")}</h3>

      {/* Input row matching screenshot */}
      {canComment && <div className="flex items-center gap-3">
        {/* Vertical blue accent pill */}
        <div className="w-1 h-9 bg-[#0284c7] rounded-full shrink-0" />

        {/* User avatar */}
        <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0 border border-border">
          {currentUserAvatar ? (
            <img src={currentUserAvatar} alt={$ui("User")} className="w-full h-full object-cover" />
          ) : (
            <i className="ri-user-fill text-muted-foreground text-sm" />
          )}
        </div>

        {/* Form with input & comments button */}
        <form onSubmit={handleSubmit} className="flex-1 flex items-center">
          <div className="relative w-full flex items-center border border-input rounded-sm bg-white focus-within:border-[#0284c7] overflow-hidden">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder=""
              disabled={submitting}
              className="w-full py-2 px-3 text-xs text-foreground bg-transparent focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="px-4 py-2 text-xs font-normal text-foreground hover:text-foreground dark:hover:text-white border-l border-border bg-muted hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? $ui("Posting...") : $ui("Comments")}
            </button>
          </div>
        </form>
      </div>}

      {/* List of comments */}
      {comments.length > 0 && (
        <div className="space-y-3 pt-3 pl-4 border-l-2 border-border">
          {comments.map((c) => (
            <div key={c.id} className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                {c.user_avatar ? (
                  <img src={c.user_avatar} alt={c.user_name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] font-bold text-muted-foreground">
                    {c.user_name ? c.user_name.slice(0, 2).toUpperCase() : "U"}
                  </span>
                )}
              </div>
              <div className="flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    {c.user_name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatRequestedOn(c.created_at)}
                  </span>
                </div>
                <p className="text-foreground text-xs whitespace-pre-wrap">
                  {c.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

