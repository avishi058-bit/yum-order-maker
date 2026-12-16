import { describe, expect, it } from "vitest";
import { mainScript } from "./appUpdate";

describe("mainScript", () => {
  it("finds the hashed main script", () => {
    expect(mainScript('<head><script type="module" crossorigin src="/assets/index-AbC12_3.js"></script></head>')).toBe("/assets/index-AbC12_3.js");
  });
  it("ignores other scripts", () => {
    expect(mainScript('<script src="/sw.js"></script><script>var a=1</script>')).toBeNull();
  });
});
