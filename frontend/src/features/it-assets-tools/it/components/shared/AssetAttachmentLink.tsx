import type { ComponentPropsWithoutRef } from "react";
import { resolveStorageImage } from "@/hooks/useStorageImage";

export function AssetAttachmentLink({ href, ...props }: ComponentPropsWithoutRef<"a"> & { href: string }) {
    return (
        <a {...props} href={href} target="_blank" rel="noopener noreferrer" onClick={async (event) => {
            event.preventDefault();
            if (!/^https?:\/\//i.test(href)) return;
            const tab = window.open("about:blank", "_blank");
            if (tab) tab.opener = null;
            const url = await resolveStorageImage(href);
            if (!/^https?:\/\//i.test(url)) {
                tab?.close();
                return;
            }
            if (tab) tab.location.replace(url);
            else window.location.assign(url);
        }} />
    );
}
