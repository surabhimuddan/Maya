import { describe, expect, it } from "vitest";
import { describeGap, evidenceLevel, formatPercent, formatPp } from "../src/lib/format";

describe("metric formatting", () => {
  it("formats signed percentage points", () => {
    expect(formatPp(12.4)).toBe("+12 pp");
    expect(formatPp(-4.6)).toBe("−5 pp");
    expect(formatPp(0.2)).toBe("0 pp");
    expect(formatPp(null)).toBe("—");
  });
  it("shows missing metrics as a dash, never zero", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(0)).toBe("0%");
  });
  it("classifies evidence by sample size", () => {
    expect(evidenceLevel(0)).toBe("none");
    expect(evidenceLevel(2)).toBe("low");
    expect(evidenceLevel(3)).toBe("ok");
  });
  it("describes calibration tentatively and flags small samples", () => {
    expect(describeGap(null, 0)).toMatch(/Not enough/);
    const over = describeGap(24, 3);
    expect(over).toMatch(/may suggest/);
    expect(over).toMatch(/only 3 scored answers/);
    expect(describeGap(-15, 10)).toMatch(/know more than you expect/);
  });
});
