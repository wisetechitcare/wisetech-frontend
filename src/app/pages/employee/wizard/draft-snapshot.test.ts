import { describe, expect, it } from "vitest";

import { documentUploadName, draftFingerprint, draftSnapshot, filesNotUploaded, storedFileFields } from "./draft-snapshot";

describe("draftSnapshot", () => {
  it("names the person and the joining date, and leaves out configuration and preview links", () => {
    const snapshot = draftSnapshot({
      firstName: " Asha", lastName: "Rao ", dateOfJoining: "2026-12-20", documentFields: [{ id: "d" }],
      bankInfo: { filePath: "b", previewUrl: "https://signed" },
    });
    expect(snapshot).toEqual({
      personName: "Asha Rao", expectedJoiningDate: "2026-12-20",
      values: { firstName: " Asha", lastName: "Rao ", dateOfJoining: "2026-12-20", bankInfo: { filePath: "b" } },
    });
  });

  it("has no name or date when they are missing or not a date yet", () => {
    expect(draftSnapshot({ dateOfJoining: "20/1" })).toMatchObject({ personName: null, expectedJoiningDate: null });
  });
});

describe("draftFingerprint", () => {
  it("is the same for the same form, whatever the order the database returned its fields in", () => {
    expect(draftFingerprint({ a: 1, b: { c: 2, d: 3 }, documentFields: [{ id: "d" }] })).toBe(draftFingerprint({ b: { d: 3, c: 2 }, a: 1 }));
    expect(draftFingerprint({ a: 1 })).not.toBe(draftFingerprint({ a: 2 }));
  });

  it("does not count what the form fills in by itself, so opening it saves nothing", () => {
    const opened = { documentInfo: [{ documentId: "pan", path: "", fileName: "" }], leaveAllocations: [{ id: "l" }] };
    expect(draftFingerprint(opened)).toBe(draftFingerprint({ documentInfo: [], leaveAllocations: [] }));
    expect(draftFingerprint({ documentInfo: [{ documentId: "pan", identityNumber: "A" }] })).not.toBe(draftFingerprint({ documentInfo: [] }));
  });
});

describe("files", () => {
  it("gives every document type its own safe name", () => {
    expect(documentUploadName("0a1b2c3d-9999", "Aadhar Card (front)")).toBe("aadhar-card-front-0a1b2c3d");
    expect(documentUploadName("0a1b2c3d-9999", "आधार")).toBe("document-0a1b2c3d");
    expect(documentUploadName("userProfilePicture")).toBe("profile-photo");
  });

  it("writes only the fields of its own row, so two uploads that finish together both stay", () => {
    const values = { documentInfo: [{ documentId: "x" }, { documentId: "y", identityNumber: "1" }] };
    expect(storedFileFields(values, "y", { path: "p", previewUrl: "v" }, "pan.pdf")).toEqual({
      "documentInfo[1].path": "p", "documentInfo[1].previewUrl": "v", "documentInfo[1].fileName": "pan.pdf",
    });
    expect(storedFileFields(values, "userProfilePicture", { path: "p" }, "me.jpg")).toEqual({ avatar: "p" });
    expect(storedFileFields(values, "gone", { path: "p" }, "a.pdf")).toEqual({});
  });

  it("finds files that were picked but never stored", () => {
    expect(filesNotUploaded({
      documentInfo: [{ fileName: "a.pdf", path: "p" }, { fileName: "pan.pdf", path: "" }],
      educationalInfo: [{ fileName: "ssc.pdf" }], bankInfo: { fileName: "passbook.pdf", filePath: "b" },
    })).toEqual(["pan.pdf", "ssc.pdf"]);
  });
});
