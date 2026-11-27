import { describe, expect, it } from "vitest";
import { emptyEnquiry, validateStep } from "@/lib/enquiry";

describe("enquiry validation", () => {
  it("requires contact details on step 1", () => {
    expect(Object.keys(validateStep(0, emptyEnquiry)).sort()).toEqual([
      "city",
      "email",
      "name",
      "phone",
    ]);
  });
  it("rejects an invalid email", () => {
    const e = validateStep(0, {
      ...emptyEnquiry,
      name: "Asha",
      email: "nope",
      phone: "9876543210",
      city: "Jaipur",
    });
    expect(e.email).toBeDefined();
  });
  it("passes a complete step 1", () => {
    expect(
      validateStep(0, {
        ...emptyEnquiry,
        name: "Asha",
        email: "a@b.co",
        phone: "9876543210",
        city: "Jaipur",
      }),
    ).toEqual({});
  });
  it("requires a project type on step 2", () => {
    expect(validateStep(1, emptyEnquiry).projectType).toBeDefined();
  });
});
