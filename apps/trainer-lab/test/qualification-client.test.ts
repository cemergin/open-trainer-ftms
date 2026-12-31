import { afterEach, expect, it, vi } from "vitest";
import { qualificationClient } from "../src/services";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["Windows NT 10.0 Chrome/128.0 Edg/128.1", "Windows NT 10.0", "Edge", "128.1"],
  ["Mac OS X 14_5 Chrome/126.0 Safari/605", "macOS 14.5", "Chrome", "126.0"],
  ["Linux Android 15 Firefox/132", "Android 15", "Firefox", "132"],
  ["iPhone OS 17_1 Version/17.1 Safari/605", "iOS 17.1", "Safari", "17.1"],
  ["Linux", "Linux", "Unknown", "Unknown"],
  ["", "Unknown", "Unknown", "Unknown"],
])(
  "records the qualification environment for %s",
  (userAgent, operatingSystem, browser, browserVersion) => {
    vi.stubGlobal("navigator", { userAgent });
    vi.stubGlobal("window", { isSecureContext: false });
    expect(qualificationClient()).toEqual({
      operatingSystem,
      browser,
      browserVersion,
      secureContext: false,
    });
  },
);
