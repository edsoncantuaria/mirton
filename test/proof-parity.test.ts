import { describe, expect, it } from "vitest";
import {
  payoutCalc,
  readjustedRent,
  splitInstallments,
} from "../src/domain.js";
import {
  ADMIN_FEE_BP,
  READJUST_BP,
  installments,
  readjusted,
  walk,
} from "../web/src/landing/proof.js";

describe("prova da landing espelha o domínio", () => {
  it("reajuste e parcelas idênticos ao servidor", () => {
    for (const rent of [0, 100001, 320000, 400000, 1890000]) {
      expect(readjusted(rent, READJUST_BP)).toBe(
        readjustedRent(rent, READJUST_BP),
      );
      expect(installments(rent + 57000, 3)).toEqual(
        splitInstallments(rent + 57000, 3),
      );
    }
  });
  it("repasse = recebido menos taxa, como o servidor", () => {
    const proof = walk(320000);
    expect(proof.newRent).toBe(334400);
    const gross = Math.min(proof.received, proof.newRent);
    expect(proof.payout).toBe(payoutCalc(gross, ADMIN_FEE_BP, 0).netCents);
    expect(proof.parts.reduce((a, b) => a + b, 0)).toBe(proof.charge);
  });
});
