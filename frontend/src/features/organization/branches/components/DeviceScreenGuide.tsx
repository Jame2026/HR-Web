import { useEffect, useRef, useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { toast } from "@/components/Toast";

export interface DeviceServer {
  host: string;
  port: number;
}

interface Row {
  label: string;
  value?: string;
  press?: boolean;
}

interface Screen {
  title: string;
  text: string;
  rows: Row[];
}

const MENU: Row[] = [{ label: "User Mgt." }, { label: "Comm.", press: true }, { label: "System" }, { label: "Data Mgt." }];

function screens(connection: "cloud" | "local", server: DeviceServer | undefined, ip: string, port: string, unknown: string): Screen[] {
  const main = { title: "Main Menu", text: "Open the menu and choose Comm.", rows: MENU };
  if (connection === "cloud") {
    return [
      main,
      { title: "Comm.", text: "Choose Cloud Server (or ADMS)", rows: [{ label: "Ethernet" }, { label: "PC Connection" }, { label: "Cloud Server", press: true }] },
      {
        title: "Cloud Server", text: "Type these values, then save", rows: [
          { label: "Enable Domain Name", value: "ON" },
          { label: "Server Address", value: server?.host ?? unknown },
          { label: "Server Port", value: server ? String(server.port) : unknown },
          { label: "Enable Proxy", value: "OFF" },
        ],
      },
    ];
  }
  return [
    main,
    { title: "Comm.", text: "Choose Ethernet", rows: [{ label: "Ethernet", press: true }, { label: "PC Connection" }, { label: "Cloud Server" }] },
    {
      title: "Ethernet", text: "Copy the IP from here into the form", rows: [
        { label: "IP Address", value: ip || unknown },
        { label: "TCP COMM. Port", value: port || unknown },
        { label: "DHCP", value: "OFF" },
      ],
    },
  ];
}

/** A drawing of the terminal's menus, showing what to press. */
export function DeviceScreenGuide({ connection, server, ip, port }: Readonly<{ connection: "cloud" | "local"; server?: DeviceServer; ip: string; port: string }>) {
  const $ui = useAppUiText();
  const [step, setStep] = useState(0);
  const address = useRef<HTMLSpanElement>(null);
  useEffect(() => setStep(0), [connection]);
  const all = screens(connection, server, ip, port, $ui("Not available"));
  const screen = all[step];
  const button = "min-h-11 rounded-lg border border-border bg-card px-4 text-sm font-semibold disabled:opacity-40";

  async function copy() {
    try {
      await navigator.clipboard.writeText(server!.host);
      toast($ui("Success"), $ui("Address copied"), "success");
    } catch {
      // Leave the address selected so it can be copied by hand.
      if (address.current) window.getSelection()?.selectAllChildren(address.current);
    }
  }

  return (
    <section aria-label={$ui("What you will see on the machine")} className="flex flex-col items-center gap-3 bg-muted/60 p-5">
      <h3 className="self-start text-sm font-semibold">{$ui("What you will see on the machine")}</h3>
      <div className="w-full max-w-xs rounded-3xl bg-slate-800 p-4">
        <div className="min-h-52 overflow-hidden rounded-lg bg-white text-slate-900" aria-live="polite">
          <p className="bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">{screen.title}</p>
          <ul>
            {screen.rows.map((row) => (
              <li key={row.label} className={`flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 text-xs font-semibold ${row.press || row.value ? "bg-blue-100" : ""}`}>
                <span>{row.label}</span>
                {row.value && <span className="break-all text-right">{row.value}</span>}
                {row.press && <i className="ri-arrow-left-line text-base text-primary" aria-label={$ui("Press here")} />}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto mt-4 h-12 w-16 rounded-xl border border-slate-500 bg-slate-900" aria-hidden="true" />
      </div>
      <p className="text-center text-sm">{$ui(screen.text)}</p>
      <div className="flex items-center gap-3">
        <button type="button" className={button} disabled={step === 0} onClick={() => setStep(step - 1)}>{$ui("Back")}</button>
        <span className="text-sm text-muted-foreground">{$ui("{{value0}} of {{value1}}", { value0: step + 1, value1: all.length })}</span>
        <button type="button" className={button} disabled={step === all.length - 1} onClick={() => setStep(step + 1)}>{$ui("Next")}</button>
      </div>
      {connection === "cloud" && (
        <div className="flex flex-col items-center gap-2">
          <span ref={address} className="break-all font-mono text-xs">{server?.host ?? $ui("Not available")}</span>
          <button type="button" className={`${button} border-primary text-primary`} disabled={!server} onClick={() => void copy()}>{$ui("Copy Address")}</button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{$ui("Menu names can differ by model.")}</p>
    </section>
  );
}
