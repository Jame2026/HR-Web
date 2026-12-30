import { useUiText } from "@/hooks/useUiText";
import { buttonClass } from "../form/formShared";

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const $ui = useUiText();
  return (
    <div role="alert" className="flex flex-col items-center gap-2 py-6">
      <p className="text-sm font-semibold text-[#B3204F]">{$ui(message)}</p>
      <button type="button" className={buttonClass} onClick={onRetry}>{$ui("Try again")}</button>
    </div>
  );
}
