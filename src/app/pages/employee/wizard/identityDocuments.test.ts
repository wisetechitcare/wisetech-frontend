import { describe, expect, it } from "vitest";
import { identityFromDocuments } from "./identityDocuments";

const documentFields = [{ id: "a", fieldName: "AADHAR CARD" }, { id: "p", fieldName: "Pan Card" }];

describe("identityFromDocuments", () => {
  it("takes the newest row of each type", () => {
    expect(identityFromDocuments({
      documentFields,
      documentInfo: [
        { documentId: "a", identityNumber: "old", path: "old.pdf", createdAt: "2026-01-01" },
        { documentId: "a", identityNumber: "new", path: "new.pdf", createdAt: "2026-02-01" },
        { documentId: "p", identityNumber: "PAN1", path: "pan.pdf" },
      ],
    })).toEqual({ aadharNumber: "new", aadharCardPath: "new.pdf", panNumber: "PAN1", panCardPath: "pan.pdf" });
  });

  it("keeps the saved values when the company does not collect that document", () => {
    expect(identityFromDocuments({
      documentFields: [],
      documentInfo: [{ path: "stray.pdf" }],
      aadharNumber: "1", aadharCardPath: "a.pdf", panNumber: "2", panCardPath: "p.pdf",
    })).toEqual({ aadharNumber: "1", aadharCardPath: "a.pdf", panNumber: "2", panCardPath: "p.pdf" });
  });
});
