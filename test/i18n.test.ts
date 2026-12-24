import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function keysOf(path: string): string[] {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const keys: string[] = [];
  const pattern =
    /^ {2}(?:"((?:[^"\\]|\\.)*)"|([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*)):\s/gm;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    keys.push(
      match[1] !== undefined
        ? (JSON.parse(`"${match[1]}"`) as string)
        : match[2],
    );
  }
  return keys;
}

describe("idiomas em paridade", () => {
  it("EN e ES têm o mesmo número e as mesmas chaves", () => {
    const en = keysOf("../web/src/i18n-en.ts");
    const es = keysOf("../web/src/i18n-es.ts");
    expect(en.length).toBeGreaterThan(170);
    expect(es.length).toBe(en.length);
    expect(new Set(en).size).toBe(en.length);
    expect(new Set(es).size).toBe(es.length);
    expect([...en].sort()).toEqual([...es].sort());
  });
});
