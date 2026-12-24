import { describe, expect, it } from "vitest";
import {
  cepError,
  cnpjError,
  documentError,
  formatCep,
  formatDocument,
  formatPhone,
  formatTime,
  emailError,
  isValidCnpj,
  isValidCpf,
  isValidDate,
  isValidPhone,
  isValidTime,
  parseDateBR,
  parseMoneyStrict,
  parsePercent,
  percentError,
  phoneDigits,
  phoneError,
  telHref,
  timeError,
  whatsappHref,
} from "../web/src/masks.js";
import { isDate, isTime } from "../src/util.js";

describe("máscaras e validações brasileiras", () => {
  it("telefone celular e fixo, com +55 e 55 colados", () => {
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("1134567890")).toBe("(11) 3456-7890");
    expect(formatPhone("+55 (11) 98765-4321")).toBe("(11) 98765-4321");
    expect(formatPhone("5511987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("551134567890")).toBe("(11) 3456-7890");
    expect(formatPhone("119")).toBe("(11) 9");
    expect(isValidPhone("(11) 98765-4321")).toBe(true);
    expect(isValidPhone("(11) 3456-7890")).toBe(true);
    expect(isValidPhone("(11) 3456")).toBe(false);
    expect(phoneDigits("+55 (11) 98765-4321")).toBe("11987654321");
    expect(telHref("(11) 98765-4321")).toBe("tel:+5511987654321");
    expect(whatsappHref("+55 11 3456-7890")).toBe("https://wa.me/551134567890");
    expect(phoneError("11987654321")).toBe("");
    expect(phoneError("123")).toContain("Telefone incompleto");
  });

  it("CPF e CNPJ com dígito verificador e máscara progressiva", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("529.982.247-26")).toBe(false);
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(formatDocument("52998224725")).toBe("529.982.247-25");
    expect(formatDocument("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatDocument("529")).toBe("529");
    expect(documentError("")).toBe("");
    expect(documentError("123.456.789-00")).toContain("CPF inválido");
    expect(documentError("529.982.247-25")).toBe("");
    expect(cnpjError("")).toBe("");
    expect(cnpjError("529.982.247-25")).toContain("14 dígitos");
    expect(cnpjError("11.222.333/0001-81")).toBe("");
  });

  it("CEP, datas, horas e percentuais", () => {
    expect(formatCep("01234567")).toBe("01234-567");
    expect(cepError("01234-567")).toBe("");
    expect(cepError("1234")).toContain("CEP incompleto");
    expect(isValidDate("2026-02-28")).toBe(true);
    expect(isValidDate("2026-02-31")).toBe(false);
    expect(isValidDate("2024-02-29")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(parseDateBR("31/02/2026")).toBe("");
    expect(parseDateBR("20/12/2026")).toBe("2026-12-20");
    expect(formatTime("1430")).toBe("14:30");
    expect(isValidTime("14:30")).toBe(true);
    expect(isValidTime("25:00")).toBe(false);
    expect(timeError("9:5")).toContain("Horário inválido");
    expect(parsePercent("4,5")).toBe(4.5);
    expect(parsePercent("abc")).toBeNull();
    expect(percentError("50", 0, 50)).toBe("");
    expect(percentError("60", 0, 50)).toContain("fora do intervalo");
    expect(emailError("a@b.com")).toBe("");
    expect(emailError("sem-arroba")).toContain("E-mail inválido");
  });

  it("valores em R$ e validação de data/hora no servidor", () => {
    expect(parseMoneyStrict("3.200,00")).toBe(320000);
    expect(parseMoneyStrict("R$ 89,90")).toBe(8990);
    expect(parseMoneyStrict("1234,5")).toBe(123450);
    expect(parseMoneyStrict("12.34")).toBe(1234);
    expect(parseMoneyStrict("abc")).toBeNull();
    expect(parseMoneyStrict("")).toBeNull();
    expect(isDate("2026-02-31")).toBe(false);
    expect(isDate("2026-12-31")).toBe(true);
    expect(isTime("10:30")).toBe(true);
    expect(isTime("24:00")).toBe(false);
  });
});
