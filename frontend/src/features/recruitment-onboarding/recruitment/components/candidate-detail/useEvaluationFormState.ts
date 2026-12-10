import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect } from "react";
import type { Candidate, Interview } from "../../types";
import { parseInterviewPanelFromNotes } from "../../utils/interviewPanelHelper";
import {
  exportInterviewEvaluationPdf,
  type InterviewEvaluationExportData,
} from "../../exports/exportInterviewEvaluationPdf";
import { exportInterviewEvaluationWord } from "../../exports/exportInterviewEvaluationWord";
import { toast } from "@/components/Toast";
import {
  parseInterviewFeedback,
  extractInterviewerSlots,
} from "./interviewEvaluationUtils";

export interface UseEvaluationFormStateProps {
  meta: {
    title: string;
    subtitle: string;
    badge: string;
    responsible: string;
    criteria: string[];
  };
  stageKey: string;
  candidate: Candidate;
  interviews?: Interview[];
  existingInterview?: Interview;
  defaultEvaluatorName: string;
  onSubmit: (payload: {
    stageKey: string;
    evaluatorName: string;
    date: string;
    overallScore: number;
    recommendation: any;
    competencies: Record<string, number>;
    strengths: string;
    concerns: string;
    notes: string;
    interviewId?: string;
  }) => Promise<void>;
}

export function useEvaluationFormState({
  meta,
  stageKey,
  candidate,
  interviews = [],
  existingInterview,
  defaultEvaluatorName,
  onSubmit,
}: UseEvaluationFormStateProps) {
  const panelInfo = existingInterview?.notes ? parseInterviewPanelFromNotes(existingInterview.notes) : null;
  const currentUserName = (defaultEvaluatorName || "").trim();

  const matchedPanelMember = panelInfo?.panelMembers?.find((m) => {
    if (!currentUserName) return false;
    const mName = m.name.trim().toLowerCase();
    const cur = currentUserName.toLowerCase();
    return mName === cur || mName.includes(cur) || cur.includes(mName);
  });

  const resolvedInitialEvaluator =
    matchedPanelMember?.name ||
    currentUserName ||
    (existingInterview?.employees
      ? `${existingInterview.employees.last_name || ""} ${existingInterview.employees.first_name || ""}`.trim()
      : "Evaluator");

  const initialParsed = parseInterviewFeedback(existingInterview?.feedback, resolvedInitialEvaluator);
  const cleanIvNotes = (existingInterview?.notes || "")
    .replace(/\[Stage:.*?\]\s*/g, "")
    .replace(/\[Panel:.*?\]\s*/g, "")
    .replace(/\[PanelIds:.*?\]\s*/g, "")
    .replace(/\[Format:.*?\]\s*/g, "")
    .trim();

  const [evaluator, setEvaluator] = useState(initialParsed.evaluator || resolvedInitialEvaluator);
  const [date, setDate] = useState(
    existingInterview?.scheduled_at ? existingInterview.scheduled_at.split("T")[0] : new Date().toISOString().split("T")[0]
  );
  const [overallScore, setOverallScore] = useState<number>(
    initialParsed.score || existingInterview?.score || (candidate.rating && candidate.rating > 0 ? candidate.rating : 4)
  );
  const [recommendation, setRecommendation] = useState<"recommend_to_hire" | "hold" | "do_not_recommend" | "available_another">(
    initialParsed.rec || "recommend_to_hire"
  );
  const [competencyScores, setCompetencyScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    meta.criteria.forEach((c) => {
      init[c] = existingInterview?.score ? Math.round(existingInterview.score) : 4;
    });
    return init;
  });
  const [strengths, setStrengths] = useState(initialParsed.strengths || "");
  const [concerns, setConcerns] = useState(initialParsed.concerns || "");
  const [notes, setNotes] = useState(initialParsed.remarks || cleanIvNotes || candidate.notes || "");

  const [offerDepartment, setOfferDepartment] = useState(candidate.department || candidate.job_postings?.department || "");
  const [director, setDirector] = useState("");
  const [officerPosition, setOfficerPosition] = useState(candidate.position || candidate.job_postings?.title || "");
  const [probationSalary, setProbationSalary] = useState(
    candidate.basic_salary ? `$${candidate.basic_salary.toLocaleString()} (Net)` : (candidate.expected_salary ? `$${candidate.expected_salary.toLocaleString()} (Net)` : "")
  );
  const [afterProbationSalary, setAfterProbationSalary] = useState(
    candidate.basic_salary ? `$${candidate.basic_salary.toLocaleString()} (Net)` : (candidate.expected_salary ? `$${candidate.expected_salary.toLocaleString()} (Net)` : "")
  );
  const [onBoardDate, setOnBoardDate] = useState(candidate.start_date || "");
  const [exportingWord, setExportingWord] = useState(false);

  useEffect(() => {
    if (existingInterview) {
      const p = parseInterviewFeedback(existingInterview.feedback, resolvedInitialEvaluator);
      const clean = (existingInterview.notes || "")
        .replace(/\[Stage:.*?\]\s*/g, "")
        .replace(/\[Panel:.*?\]\s*/g, "")
        .replace(/\[PanelIds:.*?\]\s*/g, "")
        .replace(/\[Format:.*?\]\s*/g, "")
        .trim();

      if (p.score) setOverallScore(p.score);
      else if (existingInterview.score) setOverallScore(existingInterview.score);

      const resolvedNotes = p.remarks || clean || candidate.notes || "";
      if (resolvedNotes) setNotes(resolvedNotes);

      if (p.strengths) setStrengths(p.strengths);
      if (p.concerns) setConcerns(p.concerns);
      if (p.rec) setRecommendation(p.rec);

      if (p.evaluator) {
        setEvaluator(p.evaluator);
      } else {
        setEvaluator(resolvedInitialEvaluator);
      }

      if (existingInterview.scheduled_at) {
        setDate(existingInterview.scheduled_at.split("T")[0]);
      }
    } else if (candidate.notes) {
      setNotes((prev) => prev || candidate.notes || "");
      if (candidate.rating) setOverallScore(candidate.rating);
    }
  }, [existingInterview, candidate.notes, candidate.rating, resolvedInitialEvaluator]);

  const firstIv = interviews.find((i) => i.stage === "1st-interview") || interviews[0];
  const secondIv = interviews.find((i) => i.stage === "2nd-interview") || (interviews.length > 1 ? interviews[1] : undefined);
  const firstSlots = extractInterviewerSlots(firstIv, evaluator.trim() || resolvedInitialEvaluator, date);
  const secondSlots = extractInterviewerSlots(secondIv);

  const getExportPayload = (): InterviewEvaluationExportData => ({
    candidate,
    stageKey,
    stageTitle: "INTERVIEW RESULTS",
    stageSubtitle: meta.subtitle,
    stageBadge: meta.badge,
    responsibleRole: meta.responsible,
    evaluatorName: evaluator.trim() || resolvedInitialEvaluator || "Evaluator",
    date,
    overallScore,
    recommendation,
    competencies: competencyScores,
    strengths: strengths.trim(),
    concerns: concerns.trim(),
    notes: notes.trim(),
    panelMembers: panelInfo?.panelMembers?.map((m) => ({ name: m.name, role: m.role })),
    interviewType: existingInterview?.type,
    interviewDuration: existingInterview?.duration_minutes,
    offerDepartment,
    director,
    officerPosition,
    probationSalary,
    afterProbationSalary,
    onBoardDate,
    firstInterviewers: firstSlots,
    secondInterviewers: secondSlots,
    approvedBy: {
      employerTitle: "Employer",
      name: "",
      role: "Chairwoman",
      company: "",
      date: "",
    },
  });

  const handleExportPdf = () => {
    exportInterviewEvaluationPdf(getExportPayload());
    toast(appUiText("Exporting PDF"), appUiText("Preparing official Interview Results scorecard..."), "info");
  };

  const handleExportWord = async () => {
    setExportingWord(true);
    try {
      await exportInterviewEvaluationWord(getExportPayload());
      toast(appUiText("Export Complete"), appUiText("Official Interview Results Word document (.docx) downloaded."), "success");
    } catch (err) {
      console.error("Word export failed:", err);
      toast(appUiText("Export Failed"), appUiText("Could not generate Word document."), "error");
    } finally {
      setExportingWord(false);
    }
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      stageKey,
      evaluatorName: evaluator.trim() || resolvedInitialEvaluator || "Evaluator",
      date,
      overallScore,
      recommendation,
      competencies: competencyScores,
      strengths: strengths.trim(),
      concerns: concerns.trim(),
      notes: notes.trim(),
      interviewId: existingInterview?.id,
    });
  };

  return {
    evaluator,
    setEvaluator,
    date,
    setDate,
    overallScore,
    setOverallScore,
    recommendation,
    setRecommendation,
    competencyScores,
    setCompetencyScores,
    strengths,
    setStrengths,
    concerns,
    setConcerns,
    notes,
    setNotes,
    offerDepartment,
    setOfferDepartment,
    director,
    setDirector,
    officerPosition,
    setOfficerPosition,
    probationSalary,
    setProbationSalary,
    afterProbationSalary,
    setAfterProbationSalary,
    onBoardDate,
    setOnBoardDate,
    panelInfo,
    exportingWord,
    handleExportPdf,
    handleExportWord,
    handleSubmit,
  };
}
