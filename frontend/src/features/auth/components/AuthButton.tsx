import { Button, type ButtonProps } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";

export function AuthButton({ className, size = "default", ...props }: ButtonProps) {
  return (
    <Button
      size={size}
      className={cn(
        "h-12 w-full rounded-md border border-[#2d59b5] bg-[#3567c9] text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#2857b5] focus-visible:ring-2 focus-visible:ring-[#3567c9] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-card disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
