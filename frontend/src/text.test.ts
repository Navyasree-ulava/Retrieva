import { describe, expect, it } from "vitest";
import { displayName, excerpt, keywords, shortNames } from "./text";

describe("text helpers", () => {
  it("keeps meaningful keywords and drops filler words", () => {
    expect(keywords("What must be included in a policy exception request?")).toEqual([
      "included",
      "policy",
      "exception",
      "request",
    ]);
  });

  it("returns short text unchanged", () => {
    expect(excerpt("A short passage.", "passage")).toBe("A short passage.");
  });

  it("centers a long excerpt on the first keyword and marks the cuts", () => {
    const text = `${"filler ".repeat(80)}the exception register lists approvals ${"more ".repeat(80)}`;
    const result = excerpt(text, "exception register", 200);
    expect(result).toContain("exception register");
    expect(result.startsWith("…")).toBe(true);
    expect(result.endsWith("…")).toBe(true);
    expect(result.length).toBeLessThan(230);
  });

  it("makes file names readable", () => {
    expect(displayName("Veridex_Test_Document_01_Aster_Labs_Policies.pdf")).toBe(
      "Veridex Test Document 01 Aster Labs Policies",
    );
  });

  it("drops the words every file name shares so documents stay distinguishable", () => {
    const names = shortNames([
      "Veridex_Test_Document_01_Aster_Labs_Policies.pdf",
      "Veridex_Test_Document_02_Knowledge_Platform_Guide.pdf",
    ]);
    expect([...names.values()]).toEqual(["01 Aster Labs Policies", "02 Knowledge Platform Guide"]);
  });

  it("keeps a single file name whole", () => {
    expect(shortNames(["Quarterly_Report.pdf"]).get("Quarterly_Report.pdf")).toBe(
      "Quarterly Report",
    );
  });
});
