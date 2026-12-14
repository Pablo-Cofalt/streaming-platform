import { describe, expect, it } from "vitest";
import { deviceInfo, formFactor } from "../device/form-factor";
import { initialProfile } from "./profile-choice";

const ana = { id: "a", name: "Ana" };
const tomi = { id: "t", name: "Tomi" };

describe("initialProfile", () => {
  it("enters directly when there is only one profile, even on TV", () => {
    expect(initialProfile([ana], { isTV: true, rememberedId: null })).toBe(ana);
    expect(initialProfile([ana], { isTV: false, rememberedId: null })).toBe(ana);
  });

  it("always asks on TV when there are several", () => {
    expect(initialProfile([ana, tomi], { isTV: true, rememberedId: "t" })).toBeNull();
  });

  it("reuses the last profile on phones", () => {
    expect(initialProfile([ana, tomi], { isTV: false, rememberedId: "t" })).toBe(tomi);
  });

  it("asks on phones when the remembered profile is gone or unknown", () => {
    expect(initialProfile([ana, tomi], { isTV: false, rememberedId: "deleted" })).toBeNull();
    expect(initialProfile([ana, tomi], { isTV: false, rememberedId: null })).toBeNull();
  });
});

describe("formFactor", () => {
  it("is TV by platform, tablet by short side", () => {
    expect(formFactor(true, 400, 300)).toBe("tv");
    expect(formFactor(false, 390, 844)).toBe("mobile");
    expect(formFactor(false, 1180, 820)).toBe("tablet");
    expect(formFactor(false, 844, 390)).toBe("mobile"); // phone in landscape
  });
});

describe("deviceInfo", () => {
  it("names the device for the account's device list", () => {
    expect(
      deviceInfo({ os: "android", isTV: true, formFactor: "tv", deviceName: "UnionTV" }),
    ).toEqual({ name: "UnionTV", type: "tv", platform: "androidtv" });
    expect(
      deviceInfo({
        os: "ios",
        isTV: false,
        formFactor: "mobile",
        deviceName: null,
        modelName: "iPhone 17",
      }),
    ).toEqual({ name: "iPhone 17", type: "mobile", platform: "ios" });
  });

  it("falls back to a generic name and respects the API limit", () => {
    expect(deviceInfo({ os: "android", isTV: false, formFactor: "tablet" }).name).toBe("Tablet");
    expect(
      deviceInfo({ os: "android", isTV: false, formFactor: "mobile", deviceName: "x".repeat(80) })
        .name,
    ).toHaveLength(60);
  });
});
