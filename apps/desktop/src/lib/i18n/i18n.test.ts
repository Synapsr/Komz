import { describe, expect, it } from "vitest";
import { en } from "./en";
import { fr } from "./fr";
import { getLocaleCode, getTranslations } from "./index";

describe("i18n dictionaries", () => {
  it("has identical top-level and nested keys in French and English", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    for (const key of Object.keys(fr) as Array<keyof typeof fr>) {
      const frVal = fr[key];
      const enVal = en[key];
      if (typeof frVal === "object" && !Array.isArray(frVal)) {
        expect(Object.keys(enVal as object).sort()).toEqual(Object.keys(frVal).sort());
      }
    }
  });

  it("defaults to French and maps locale codes", () => {
    expect(getTranslations("fr").appName).toBe("Komz");
    expect(getTranslations("en").nav.settings).toBe("Settings");
    expect(getLocaleCode("fr")).toBe("fr-FR");
    expect(getLocaleCode("en")).toBe("en-US");
  });
});
