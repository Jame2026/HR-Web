import { useUiText } from "@/hooks/useUiText";
import { RoomIllustration } from "./RoomIllustration";
import type { RoomBranch } from "./roomFormModel";
import type { RoomForm } from "./useRoomForm";

export function RoomPreview({ form, branches }: { form: RoomForm; branches: RoomBranch[] }) {
  const $ui = useUiText();
  const { values, photo } = form;
  const branch = branches.find((item) => item.id === values.branch)?.name ?? $ui("No branch yet");
  const seats = Number(values.capacity) || 0;
  const details = { value0: branch, value1: values.floor, value2: seats };

  return (
    <aside aria-label={$ui("Live preview")} className="min-w-0 self-start overflow-hidden rounded-xl bg-[#F3F5FA] text-[#161B2E] dark:bg-slate-900 dark:text-slate-100 md:sticky md:top-0">
      <div className="aspect-video w-full">
        {photo.url
          ? <img src={photo.url} alt={$ui("Room photo")} className="h-full w-full object-cover" />
          : <RoomIllustration color={values.color} />}
      </div>
      <div className="space-y-3 p-4">
        <div>
          <p className="break-words text-lg font-bold">{values.name.trim() || $ui("Room name")}</p>
          <p className="break-words text-sm text-[#5A627A] dark:text-slate-400">
            {seats === 1 ? $ui("{{value0}}, Floor {{value1}}, 1 seat", details) : $ui("{{value0}}, Floor {{value1}}, {{value2}} seats", details)}
          </p>
        </div>
        {values.amenities.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {values.amenities.map((name) => (
              <li key={name} className="rounded-full border border-[#C3CADD] bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800">{$ui(name)}</li>
            ))}
          </ul>
        ) : <p className="text-sm text-[#5A627A] dark:text-slate-400">{$ui("No equipment selected")}</p>}
        <div className="rounded-[10px] border-l-4 p-3 text-sm text-[#161B2E]"
          style={{ borderColor: values.color, backgroundColor: `color-mix(in srgb, ${values.color} 16%, white)` }}>
          <p className="font-semibold">{$ui("Example booking")}</p>
          <p>{$ui("09:00 to 10:00")}</p>
        </div>
      </div>
    </aside>
  );
}
