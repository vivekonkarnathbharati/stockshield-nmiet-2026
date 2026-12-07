import { describe, expect, it } from "vitest";
import { parseAndValidateSkuCsv, SAMPLE_SKU_CSV } from "@/lib/engine/csvImport";

describe("csvImport", () => {
  it("parses valid sample CSV rows including quoted fields with commas", () => {
    const res = parseAndValidateSkuCsv(SAMPLE_SKU_CSV);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.skus).toHaveLength(4);
      expect(res.skus[0].id).toBe("SKU-101");
      expect(res.skus[0].name).toBe("Caliper Pin, M10");
      expect(res.skus[3].isImported).toBe(true);
      expect(res.summary.suppliersCount).toBe(4);
    }
  });

  it("rejects empty or oversize CSV files", () => {
    expect(parseAndValidateSkuCsv("id,name\n").ok).toBe(false);
    const huge = "id,name,c,s,1,2,3,4,5,6\n" + "A,B,Fasteners,SUP-CHAKAN,10,1000,10,2,3,100\n".repeat(600);
    expect(parseAndValidateSkuCsv(huge).ok).toBe(false);
  });
});
