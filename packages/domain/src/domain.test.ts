import { describe, expect, it } from "vitest";
import {
  ageRatingLabels,
  ageRatings,
  allowedRatings,
  SLUG_PATTERN,
  canSearch,
  searchWords,
  errorCodes,
  errorMessage,
  isValidAvatar,
  limits,
  validateEmail,
  validatePassword,
  validateProfileName,
} from "./index.js";

describe("errorMessage", () => {
  it("has a Spanish text for every known code", () => {
    const generic = errorMessage("SOMETHING_NEW");
    for (const code of errorCodes.filter((c) => c !== "UNKNOWN")) {
      const text = errorMessage(code);
      expect(text, code).not.toBe(generic);
      expect(text, code).not.toMatch(/[A-Z]{2,}_/); // never leaks a raw code
    }
  });

  it("falls back to a generic text for unknown codes", () => {
    expect(errorMessage("SOMETHING_NEW")).toBe("Algo salió mal. Probá de nuevo.");
  });

  it("says how long to wait when rate limited", () => {
    expect(errorMessage("TOO_MANY_REQUESTS", { retryAfterSeconds: 30 })).toContain("1 minuto.");
    expect(errorMessage("TOO_MANY_REQUESTS", { retryAfterSeconds: 600 })).toContain("10 minutos");
    expect(errorMessage("TOO_MANY_REQUESTS")).toContain("unos minutos");
  });

  it("uses the shared limits", () => {
    expect(errorMessage("PROFILE_LIMIT")).toContain(String(limits.profiles));
  });
});

describe("form validation", () => {
  it("checks e-mails", () => {
    expect(validateEmail("  Ana@Mail.com ")).toBeNull();
    expect(validateEmail("")).toBe("Ingresá tu email.");
    expect(validateEmail("ana@mail")).toBe("Ingresá un email válido.");
    expect(validateEmail("ana @mail.com")).toBe("Ingresá un email válido.");
    expect(validateEmail(`${"a".repeat(250)}@m.co`)).toBe("Ingresá un email válido.");
  });

  it("checks passwords with the API's rules", () => {
    expect(validatePassword("1234567")).toMatch(/al menos 8/);
    expect(validatePassword("12345678")).toBeNull();
    expect(validatePassword("x".repeat(129))).toMatch(/como máximo 128/);
    expect(validatePassword("Ana@Mail.com", " ana@mail.com")).toMatch(/no puede ser tu email/);
  });

  it("checks profile names and avatars", () => {
    expect(validateProfileName("  ")).toBe("Ingresá un nombre.");
    expect(validateProfileName("Tomás")).toBeNull();
    expect(validateProfileName("x".repeat(31))).toMatch(/30/);
    expect(isValidAvatar("rocket-2")).toBe(true);
    expect(isValidAvatar("../etc")).toBe(false);
  });
});

describe("allowedRatings", () => {
  it("limits kids profiles to ATP", () => {
    expect(allowedRatings({ isKids: true })).toEqual(["atp"]);
  });

  it("lets other profiles see every rating", () => {
    expect(allowedRatings({ isKids: false })).toEqual([...ageRatings]);
  });

  it("has a label for every rating", () => {
    for (const r of ageRatings) expect(ageRatingLabels[r]).toMatch(/^(ATP|\+\d+)$/);
  });
});

describe("SLUG_PATTERN", () => {
  it("accepts lowercase words joined by dashes", () => {
    expect(SLUG_PATTERN.test("night-of-the-living-dead-1968")).toBe(true);
  });

  it.each(["", "Nosferatu", "a--b", "-a", "a-", "../etc", "a b", "ñandú"])("rejects %j", (s) => {
    expect(SLUG_PATTERN.test(s)).toBe(false);
  });
});

describe("searchWords", () => {
  it("lowercases and strips accents, ñ included", () => {
    expect(searchWords("Metrópolis")).toEqual(["metropolis"]);
    expect(searchWords("El Señor  de la NOCHE")).toEqual(["el", "senor", "de", "la", "noche"]);
  });

  it("drops punctuation and symbols that could reach a query", () => {
    expect(searchWords("  ¡nosferatu!' OR 1=1; --")).toEqual(["nosferatu", "or", "1", "1"]);
    expect(searchWords("&|!:*()")).toEqual([]);
  });

  it("keeps at most eight words", () => {
    expect(searchWords("a b c d e f g h i j")).toHaveLength(8);
  });
});

describe("canSearch", () => {
  it("needs two letters once symbols and spaces are dropped", () => {
    expect(canSearch("no")).toBe(true);
    expect(canSearch("¡x!")).toBe(false);
    expect(canSearch("  ")).toBe(false);
  });
});
