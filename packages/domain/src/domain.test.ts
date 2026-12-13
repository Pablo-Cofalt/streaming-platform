import { describe, expect, it } from "vitest";
import {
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
