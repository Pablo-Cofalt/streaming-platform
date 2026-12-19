import { describe, expect, it } from "vitest";
import { backAction } from "./back";

describe("backAction", () => {
  it("takes Buscar and Perfil back to Inicio, on TV and phone", () => {
    for (const tv of [true, false]) {
      for (const navFocused of [true, false]) {
        expect(backAction({ pathname: "/search", tv, navFocused })).toBe("go-home");
        expect(backAction({ pathname: "/profile", tv, navFocused })).toBe("go-home");
      }
    }
  });

  it("on the TV home, goes to the sidebar first and only then asks to exit", () => {
    expect(backAction({ pathname: "/", tv: true, navFocused: false })).toBe("focus-nav");
    expect(backAction({ pathname: "/", tv: true, navFocused: true })).toBe("confirm-exit");
  });

  it("leaves the phone home to Android", () => {
    expect(backAction({ pathname: "/", tv: false, navFocused: false })).toBe("system");
  });
});
