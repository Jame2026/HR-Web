import { UAParser } from "ua-parser-js";

export function parseDeviceFromUserAgent(uaString?: string): {
  browser: string;
  os: string;
  deviceType?: string;
  deviceVendor?: string;
  deviceModel?: string;
} {
  const ua = uaString || (typeof navigator !== "undefined" ? navigator.userAgent : "");
  if (!ua) {
    return { browser: "Chrome", os: "Windows" };
  }

  const parser = new UAParser(ua);
  const result = parser.getResult();

  const browser = result.browser.name || "Chrome";
  let os = result.os.name || "Windows";
  if (os === "Mac OS") os = "macOS";

  return {
    browser,
    os,
    deviceType: result.device.type,
    deviceVendor: result.device.vendor,
    deviceModel: result.device.model,
  };
}

export function getDeviceIcon(os: string, deviceType?: string): string {
  if (deviceType === "mobile" || os === "iOS") {
    return "ri-smartphone-line";
  }
  if (deviceType === "tablet") {
    return "ri-tablet-line";
  }
  switch (os) {
    case "macOS":
    case "iOS":
      return "ri-apple-fill";
    case "Windows":
      return "ri-windows-fill";
    case "Android":
      return "ri-android-fill";
    default:
      if (os.toLowerCase().includes("linux") || os.toLowerCase().includes("ubuntu")) {
        return "ri-terminal-box-line";
      }
      return "ri-computer-line";
  }
}

