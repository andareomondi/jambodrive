import { describe, expect, it } from "vitest";
import {
  isCarPhotoUrl,
  normalizeKenyanPhone,
  photoProgress,
  validateCar,
  validatePersonal,
} from "@/lib/partner/validation";

const today = new Date("2026-12-24T00:00:00Z");
const base = { firstName: "Amina", lastName: "Otieno", dateOfBirth: "1990-05-01", phone: "0712 345 678", carCount: 2 };

describe("normalizeKenyanPhone", () => {
  it("accepts local, international and 254 forms", () => {
    expect(normalizeKenyanPhone("0712345678")).toBe("+254712345678");
    expect(normalizeKenyanPhone("+254 712 345 678")).toBe("+254712345678");
    expect(normalizeKenyanPhone("254110123456")).toBe("+254110123456");
  });
  it("rejects malformed numbers", () => {
    expect(normalizeKenyanPhone("12345")).toBeNull();
    expect(normalizeKenyanPhone("0812345678")).toBeNull();
  });
});

describe("validatePersonal", () => {
  it("accepts a valid adult", () => {
    const result = validatePersonal(base, today);
    expect(result.ok).toBe(true);
  });
  it("rejects anyone under 18", () => {
    const result = validatePersonal({ ...base, dateOfBirth: "2010-01-01" }, today);
    expect(result.ok).toBe(false);
  });
  it("rejects a car count outside 1 to 10", () => {
    expect(validatePersonal({ ...base, carCount: 0 }, today).ok).toBe(false);
    expect(validatePersonal({ ...base, carCount: 11 }, today).ok).toBe(false);
  });
});

const car = {
  manufacturer: "Toyota",
  model: "Prado",
  year: 2019,
  type: "suv" as const,
  transmission: "automatic" as const,
  fuel: "diesel" as const,
  seats: 7,
  payoutPerDay: 6000,
  fuelConsumption: "",
  description: "",
  features: [" Sunroof ", ""],
};

describe("validateCar", () => {
  it("trims text and drops empty features", () => {
    const result = validateCar(car, today);
    expect(result.ok && result.value.features).toEqual(["Sunroof"]);
  });
  it("rejects an unknown car type", () => {
    expect(validateCar({ ...car, type: "van" as never }, today).ok).toBe(false);
  });
  it("rejects a non-positive payout", () => {
    expect(validateCar({ ...car, payoutPerDay: 0 }, today).ok).toBe(false);
  });
});

describe("photos", () => {
  it("needs five photos", () => {
    expect(photoProgress(4)).toEqual({ complete: false, missing: 1 });
    expect(photoProgress(5)).toEqual({ complete: true, missing: 0 });
  });
  it("accepts only car photos under partner-submissions in our bucket", () => {
    const supa = "https://axpglbklaqelbbkbynul.supabase.co";
    expect(isCarPhotoUrl(`${supa}/storage/v1/object/public/car-images/partner-submissions/u/a.webp`, supa)).toBe(true);
    expect(isCarPhotoUrl("https://evil.example/storage/v1/object/public/car-images/partner-submissions/a.webp", supa)).toBe(false);
    expect(isCarPhotoUrl(`${supa}/storage/v1/object/public/car-images/cars/a.webp`, supa)).toBe(false);
  });
});
