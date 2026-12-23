import { useEffect, useState } from "react";
import { DEFAULT_BU_COMPANY_NAME, DEFAULT_OPS_LOGO } from "@/services/form-logo/formLogoConstants";
import { api } from "@/shared/lib/apiClient";

export type Logo = { png: string; width: number; height: number };
export type Company = { name: string; logo: Logo | null };

/** Convert any image to PNG for Excel and trim the empty margin so the mark prints at a readable size. */
async function trimLogo(source: string): Promise<Logo | null> {
    try {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.src = source;
        await image.decode();
        const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext("2d");
        if (!context) return null;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let [left, top, right, bottom] = [canvas.width, canvas.height, -1, -1];
        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                const i = (y * canvas.width + x) * 4;
                const white = data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245;
                if (data[i + 3] < 10 || white) continue;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }
        if (right < left) return null;

        const width = right - left + 1;
        const height = bottom - top + 1;
        const trimmed = document.createElement("canvas");
        trimmed.width = width;
        trimmed.height = height;
        trimmed.getContext("2d")?.drawImage(canvas, left, top, width, height, 0, 0, width, height);
        return { png: trimmed.toDataURL("image/png"), width, height };
    } catch {
        return null;
    }
}

/** Load the company name and logo before printing. Waiting on click could trigger the pop-up blocker. */
export function useCompany() {
    const [company, setCompany] = useState<Company>({ name: DEFAULT_BU_COMPANY_NAME, logo: null });

    useEffect(() => {
        let active = true;
        async function load() {
            type Setting = { key: string; value: string | null };
            const settings = await api
                .get<Setting[]>("/settings/system?keys=company_name,bu_ops_logo")
                .catch((): Setting[] => []);
            const find = (key: string) => settings.find((item) => item.key === key)?.value?.trim();
            const logo = (await trimLogo(find("bu_ops_logo") || DEFAULT_OPS_LOGO)) ?? (await trimLogo(DEFAULT_OPS_LOGO));
            if (active) setCompany({ name: find("company_name") || DEFAULT_BU_COMPANY_NAME, logo });
        }
        void load();
        return () => {
            active = false;
        };
    }, []);

    return company;
}
