import { describe, expect, test } from "vitest";

import { normalizeName } from "./normalize-name";

describe("normalizeName", () => {
  test("trims and collapses whitespace", () => {
    expect(normalizeName("  牛乳   特濃 ")).toBe("牛乳 特濃");
  });

  test("normalizes full-width alphanumerics and lowercases", () => {
    expect(normalizeName("ＡＢＣ１２３")).toBe("abc123");
    expect(normalizeName("Milk")).toBe("milk");
  });

  test("normalizes half-width katakana", () => {
    expect(normalizeName("ﾄｲﾚｯﾄﾍﾟｰﾊﾟｰ")).toBe("トイレットペーパー");
  });

  test("does not unify hiragana and katakana", () => {
    expect(normalizeName("たまご")).not.toBe(normalizeName("タマゴ"));
  });
});
