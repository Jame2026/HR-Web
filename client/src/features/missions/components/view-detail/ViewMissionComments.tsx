import React, { useState } from "react";
import type { MissionComment } from "../../types";
import { addMissionComment } from "../../services/missionService";
import { formatRequestedOn } from "../../utils/missionDateUtils";

interface ViewMissionCommentsProps {
  missionId: string;
  initialComments?: MissionComment[];
  currentUserAvatar?: string;
}

export const ViewMissionComments: React.FC<ViewMissionCommentsProps> = ({
  missionId,
  initialComments = [],
  currentUserAvatar,
}) => {
  const [comments, setComments] = useState<MissionComment[]>(initialComments);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        COMMENTS
      </h3>

      {/* Input row matching screenshot */}
      <div className="flex items-center gap-3">
        {/* Vertical blue accent pill */}
        <div className="w-1 h-9 bg-[#0284c7] rounded-full shrink-0" />

        {/* User avatar */}
        <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
          {currentUserAvatar ? (
            <img src={currentUserAvatar} alt="User" className="w-full h-full object-cover" />
          ) : (
            <i className="ri-user-fill text-slate-400 text-sm" />
          )}
        </div>

        {/* Form with input & comments button */}
        <form onSubmit={handleSubmit} className="flex-1 flex items-center">
          <div className="relative w-full flex items-center border border-slate-300 dark:border-slate-700 rounded-sm bg-white dark:bg-slate-900 focus-within:border-[#0284c7] overflow-hidden">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder=""
              disabled={submitting}
              className="w-full py-2 px-3 text-xs text-slate-800 dark:text-slate-100 bg-transparent focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="px-4 py-2 text-xs font-normal text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border-l border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Posting..." : "Comments"}
            </button>
          </div>
        </form>
      </div>

      {/* List of comments */}
      {comments.length > 0 && (
        <div className="space-y-3 pt-3 pl-4 border-l-2 border-slate-100 dark:border-slate-800">
          {comments.map((c) => (
            <div key={c.id} className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                {c.user_avatar ? (
                  <img src={c.user_avatar} alt={c.user_name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] font-bold text-slate-500">
                    {c.user_name ? c.user_name.slice(0, 2).toUpperCase() : "U"}
                  </span>
                )}
              </div>
              <div className="flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {c.user_name}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {formatRequestedOn(c.created_at)}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 text-xs whitespace-pre-wrap">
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

