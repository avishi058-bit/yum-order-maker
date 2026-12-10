import { describe, expect, it } from "vitest";
import { COURIER_AGREEMENT_PAGES, COURIER_CONFIRMATIONS, COURIER_DOCUMENTS } from "./courierAgreement";

describe("courier agreement", () => {
  it("has the 3 pages with all 15 sections and appendix A", () => {
    expect(COURIER_AGREEMENT_PAGES).toHaveLength(3);
    const text = COURIER_AGREEMENT_PAGES.flat().join("\n");
    for (let n = 1; n <= 15; n++) expect(text).toContain(`${n}. `);
    expect(text).toContain("נספח א'");
    expect(text).toContain("70%");
  });
  it("asks for the 4 confirmations and the 3 required documents (same kinds as the database)", () => {
    expect(COURIER_CONFIRMATIONS).toHaveLength(4);
    expect(COURIER_DOCUMENTS.filter((d) => d.required).map((d) => d.kind)).toEqual(["id_card", "driving_license", "compulsory_insurance"]);
  });
});
