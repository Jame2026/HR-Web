import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { ProfileSkillsField } from "./ProfileSkillsField";
import { ProfileLanguagesField } from "./ProfileLanguagesField";

interface ProfileSkillsAndLanguagesProps {
  skills: string[];
  setSkills: React.Dispatch<React.SetStateAction<string[]>>;
  languages: string[];
  setLanguages: React.Dispatch<React.SetStateAction<string[]>>;
}

export function ProfileSkillsAndLanguages({
  skills,
  setSkills,
  languages,
  setLanguages,
}: ProfileSkillsAndLanguagesProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border p-6 shadow-2xs space-y-6">
      <h4 className="text-[13px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
        <i className="ri-medal-line text-primary text-[15px]"></i>
        <span>{$ui("Skills & Languages")}</span>
      </h4>

      <ProfileSkillsField skills={skills} setSkills={setSkills} />
      <ProfileLanguagesField languages={languages} setLanguages={setLanguages} />
    </div>
  );
}
