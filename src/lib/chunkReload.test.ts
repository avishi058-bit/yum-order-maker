import { describe, expect, it } from "vitest";
import { isChunkLoadError } from "./chunkReload";

describe("chunk load errors after a deploy", () => {
  it("recognises the browser messages", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/GroupOrder-DT92z7zH.js"))).toBe(true);
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error("error loading dynamically imported module"))).toBe(true);
  });
  it("ignores other errors", () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined"))).toBe(false);
  });
});
