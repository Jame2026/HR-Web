import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";

interface ProfileSkillsFieldProps {
  skills: string[];
  setSkills: React.Dispatch<React.SetStateAction<string[]>>;
}

const COMMON_SKILL_SUGGESTIONS = [
  "Leadership",
  "Management",
  "Communication",
  "React",
  "TypeScript",
  "Node.js",
  "PostgreSQL",
  "HR Operations",
  "Talent Acquisition",
  "Project Management",
];

export function ProfileSkillsField({ skills, setSkills }: ProfileSkillsFieldProps) {
  const $ui = useAppUiText();
  const [skillInput, setSkillInput] = useState("");

  const handleAddSkill = (text?: string) => {
    const val = (text || skillInput).trim().replace(/,/g, "");
    if (val && !skills.includes(val)) {
      setSkills([...skills, val]);
      if (!text) setSkillInput("");
    }
  };

  const handleKeyDownSkill = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddSkill();
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  return (
    <div>
      <label className="text-[12px] font-bold text-foreground block mb-2">{$ui("Core Competencies & Skills")}</label>

      <div className="flex flex-wrap gap-2 mb-3">
        {skills.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-blue-50/80 text-primary border border-blue-200/70 shadow-2xs transition-all hover:bg-blue-100"
          >
            <span>{skill}</span>
            <button
              type="button"
              onClick={() => handleRemoveSkill(skill)}
              className="hover:text-rose-600 transition-colors cursor-pointer text-[13px]"
            >
              <i className="ri-close-line"></i>
            </button>
          </span>
        ))}
        {skills.length === 0 && (
          <span className="text-[12px] text-muted-foreground italic py-1">{$ui("No skills added yet. Type below or select from suggestions.")}</span>
        )}
      </div>

      <div className="flex gap-2 mb-2">
        <input
          type="text"
          value={skillInput}
          onChange={(e) => setSkillInput(e.target.value)}
          onKeyDown={handleKeyDownSkill}
          placeholder={$ui("Add skill (press Enter)...")}
          className="flex-1 px-4 py-2 bg-muted border border-border rounded-xl text-[13px] text-foreground focus:outline-none focus:border-primary focus:bg-white"
        />
        <button
          type="button"
          onClick={() => handleAddSkill()}
          className="px-4 py-2 bg-muted hover:bg-accent text-foreground font-semibold rounded-xl text-[12px] cursor-pointer transition-colors"
        >{$ui("+ Add")}</button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] text-muted-foreground font-medium mr-1">{$ui("Quick Add:")}</span>
        {COMMON_SKILL_SUGGESTIONS.filter((s) => !skills.includes(s)).slice(0, 6).map((suggested) => (
          <button
            key={suggested}
            type="button"
            onClick={() => handleAddSkill(suggested)}
            className="px-2 py-0.5 rounded-lg bg-muted hover:bg-blue-50 hover:text-primary hover:border-blue-200 text-foreground text-[11px] border border-border transition-colors cursor-pointer"
          >
            + {suggested}
          </button>
        ))}
      </div>
    </div>
  );
}
