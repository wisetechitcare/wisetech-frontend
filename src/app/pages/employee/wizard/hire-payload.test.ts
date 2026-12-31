import { describe, expect, it } from "vitest";

import { deductionsToSave, detailsPayload, employeePayload, newLoginPayload, restoreDraft, storedDatesForForm, storedRejoinForForm, storedWorkExpForForm, type WizardValues } from "./hire-payload";

const values = (over: Partial<WizardValues> = {}): WizardValues => ({
  firstName: "Asha", lastName: "Rao", personalEmailId: "asha@home.example", personalPhoneNumber: "9811111111", dateOfBirth: "1995-05-05",
  isEmployeeActive: "1", isAdmin: "0", gender: "1", maritalStatus: "0", meal: "1", method: "0", dateOfJoining: "2026-12-20",
  ctcInLpa: "600000", professionalFeesEnabled: "true", professionalFeesType: "PERCENTAGE", professionalFeesAmount: "500", professionalFeesPercentage: "10",
  tds2Enabled: "false", tds2Amount: "99", retentionEnabled: "true", retentionType: "FIXED", retentionAmount: "1,000", retentionStartDate: "",
  reimbursementLimitPerRequest: "", designationId: "", isHiddenFromStaff: false,
  educationalInfo: [{ qualificationName: "SSC", passingYear: "2010", filePath: "p" }, {}],
  familyInfo: [{ name: "Ravi", relationship: "Parent", mobileNumber: "98" }, { name: "" }],
  workExpInfo: [{ companyName: "", jobTitle: "" }],
  rejoinHistory: [{ dateOfReJoining: "", dateOfReExit: "", reason: "" }],
  emergencyDetails: { bloodGroup: "O_POS", allergies: "" },
  addressInfo: { permanentAddressLine1: "1 Road", presentAddressLine1: "1 Road", presentCity: "Pune", permanentCity: "Pune" },
  bankInfo: { accountNumber: "123", bankName: "", filePath: "bank", previewUrl: "https://signed" },
  documentFields: [{ id: "doc-pan", fieldName: "Pan Card" }],
  documentInfo: [
    { documentId: "doc-pan", identityNumber: "ABCDE1234F", path: "pan", fileName: "pan.pdf", previewUrl: "https://signed", employeeId: "" },
    { documentId: "doc-2", identityNumber: "", path: "", fileName: "" },
  ],
  ...over,
});

describe("employeePayload", () => {
  it("sends only the fee fields of the chosen type, and clears a switched-off deduction", () => {
    expect(employeePayload(values(), "org-1")).toMatchObject({
      companyId: "org-1", ctcInLpa: "600000", paymentMode: "inherit", nonVegMealPreference: true,
      professionalFeesEnabled: true, professionalFeesType: "PERCENTAGE", professionalFeesAmount: null, professionalFeesPercentage: 10,
      tds2Enabled: false, tds2Amount: null,
      retentionEnabled: true, retentionAmount: 1000, retentionStartDate: "2026-12-20",
      panNumber: "ABCDE1234F", panCardPath: "pan", reimbursementLimitPerRequest: null,
    });
  });

  it("leaves out fields nobody filled in", () => {
    const payload = employeePayload(values(), "org-1");
    for (const key of ["designationId", "branchId", "dateOfExit", "avatar"]) expect(payload).not.toHaveProperty(key);
  });
});

// An edit form that never received the stored pay starts with every deduction switched off. Saving that
// back would turn off retention, TDS 2 and professional fees the employee actually has.
describe("deductionsToSave", () => {
  const DEDUCTION_KEYS = [
    "professionalFeesEnabled", "professionalFeesAmount", "tds2Enabled", "tds2Amount",
    "retentionEnabled", "retentionAmount", "retentionStartDate", "retentionEndDate",
  ];

  it("sends nothing when the stored pay was not loaded, so the saved deductions stay as they are", () => {
    const blankForm = values({ professionalFeesEnabled: "false", tds2Enabled: "false", retentionEnabled: "false" });
    expect(deductionsToSave(blankForm, false)).toEqual({});
  });

  it("sends the whole block once the stored pay was loaded, so switching one off still clears it", () => {
    const payload = deductionsToSave(values({ retentionEnabled: "false" }), true);
    for (const key of DEDUCTION_KEYS) expect(payload).toHaveProperty(key);
    expect(payload).toMatchObject({ retentionEnabled: false, retentionAmount: null, professionalFeesEnabled: true });
  });
});

describe("detailsPayload", () => {
  it("sends the filled rows only, and never a preview link", () => {
    const details = detailsPayload(values());
    expect(details.education).toEqual([{ qualificationName: "SSC", degree: "SSC", filePath: "p", passingYear: "2010" }]);
    expect(details.emergencyContacts).toEqual([{ name: "Ravi", mobileNumber: "98", relation: "Parent" }]);
    expect(details.experience).toEqual([]);
    expect(details.rejoin).toEqual([]);
    expect(details.bank).toEqual({ accountNumber: "123", filePath: "bank" });
    expect(details.emergency).toEqual({ bloodGroup: "O_POS" });
    expect(details.documents).toEqual([{ documentId: "doc-pan", identityNumber: "ABCDE1234F", path: "pan", fileName: "pan.pdf" }]);
    expect(JSON.stringify(details)).not.toContain("signed");
  });

  it("sends one address when present and permanent are the same", () => {
    expect(detailsPayload(values()).address).toEqual({ permanentAddressLine1: "1 Road", permanentCity: "Pune" });
  });
});

describe("newLoginPayload", () => {
  it("carries the person and no blank optional field", () => {
    expect(newLoginPayload(values({ notes: "" }))).toEqual({
      firstName: "Asha", lastName: "Rao", isActive: true, isAdmin: false, dateOfBirth: "1995-05-05",
      personalPhoneNumber: "9811111111", personalEmailId: "asha@home.example",
    });
  });
});

describe("restoreDraft", () => {
  it("puts a fresh preview link beside each stored file", () => {
    const restored = restoreDraft(
      { values: { bankInfo: { filePath: "bank" }, documentInfo: [{ path: "pan" }, { path: "" }], educationalInfo: [{ filePath: "edu" }] } },
      { bank: "view-bank", pan: "view-pan", edu: "view-edu" },
    );
    expect(restored).toEqual({
      bankInfo: { filePath: "bank", previewUrl: "view-bank" },
      documentInfo: [{ path: "pan", previewUrl: "view-pan" }, { path: "" }],
      educationalInfo: [{ filePath: "edu", previewUrl: "view-edu" }],
    });
  });

  it("is empty for a case nobody has filled in", () => {
    expect(restoreDraft(null, {})).toEqual({});
  });
});

describe("storedDatesForForm", () => {
  it("hands the pickers a plain YYYY-MM-DD for the dates the API returns as ISO datetimes", () => {
    expect(
      storedDatesForForm({
        dateOfJoining: "2022-07-25T00:00:00.000Z",
        dateOfExit: "2026-01-31T00:00:00.000Z",
        anniversary: "2020-02-14T00:00:00.000Z",
        users: { dateOfBirth: "2000-01-22T00:00:00.000Z" },
      }),
    ).toEqual({ dateOfBirth: "2000-01-22", dateOfJoining: "2022-07-25", dateOfExit: "2026-01-31", anniversary: "2020-02-14" });
  });

  it("reads the birth date from the nested user, and falls back to a top-level one", () => {
    expect(storedDatesForForm({ dateOfBirth: "1995-05-05T00:00:00.000Z" }).dateOfBirth).toBe("1995-05-05");
  });

  it("leaves a date that is not set empty instead of inventing one", () => {
    expect(storedDatesForForm({ dateOfJoining: null, users: {} })).toEqual({ dateOfBirth: "", dateOfJoining: "", dateOfExit: "", anniversary: "" });
  });
});

describe("stored rows with dates", () => {
  it("gives the pickers plain days, and reads a job without an end as the current one", () => {
    expect(storedWorkExpForForm([
      { id: "1", fromDate: "2020-01-01T00:00:00.000Z", toDate: "2021-01-01T00:00:00.000Z" },
      { id: "2", fromDate: "2021-01-01T00:00:00.000Z", toDate: null },
      { id: "3", fromDate: null, toDate: null },
    ])).toEqual([
      { id: "1", fromDate: "2020-01-01", toDate: "2021-01-01", isCurrentEmployer: false },
      { id: "2", fromDate: "2021-01-01", toDate: "", isCurrentEmployer: true },
      { id: "3", fromDate: "", toDate: "", isCurrentEmployer: false },
    ]);
    expect(storedRejoinForForm([{ dateOfReJoining: "2024-02-01T00:00:00.000Z", dateOfReExit: null }]))
      .toEqual([{ dateOfReJoining: "2024-02-01", dateOfReExit: "" }]);
  });
});
