/** Máscaras e validações brasileiras usadas nos formulários e nos testes. */

export const onlyDigits = (value: string | number | null | undefined): string =>
  String(value ?? "").replace(/\D/g, "");

/** Telefone brasileiro: (11) 98765-4321 (celular) e (11) 3456-7890 (fixo). */
export function formatPhone(value: string): string {
  let digits = onlyDigits(value);
  if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
  digits = digits.slice(0, 11);
  if (!digits) return "";
  if (digits.length <= 2) return `(${digits}`;
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (digits.length <= 10)
    return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4, 8)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5, 9)}`;
}

/** Dígitos locais (DDD + número), sem 55 e sem máscara, para tel:/wa.me. */
export function phoneDigits(value: string): string {
  let digits = onlyDigits(value);
  if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
  return digits.slice(0, 11);
}

export function isValidPhone(value: string): boolean {
  const digits = phoneDigits(value);
  return digits.length === 10 || digits.length === 11;
}

export function phoneError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  return isValidPhone(value)
    ? ""
    : "Telefone incompleto: informe DDD e número (10 ou 11 dígitos).";
}

export const telHref = (value: string): string => {
  const digits = phoneDigits(value);
  return digits ? `tel:+55${digits}` : "";
};

export const whatsappHref = (value: string): string => {
  const digits = phoneDigits(value);
  return digits ? `https://wa.me/55${digits}` : "";
};

function cpfValid(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  for (let t = 9; t < 11; t++) {
    let sum = 0;
    for (let i = 0; i < t; i++) sum += Number(digits[i]) * (t + 1 - i);
    let check = (sum * 10) % 11;
    if (check === 10) check = 0;
    if (check !== Number(digits[t])) return false;
  }
  return true;
}

function cnpjValid(digits: string): boolean {
  if (!/^\d{14}$/.test(digits) || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (length: number) => {
    let sum = 0;
    let weight = length - 7;
    for (let i = 0; i < length; i++) {
      sum += Number(digits[i]) * weight;
      weight -= 1;
      if (weight < 2) weight = 9;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return calc(12) === Number(digits[12]) && calc(13) === Number(digits[13]);
}

function formatCpfDigits(digits: string): string {
  let out = digits.slice(0, 3);
  if (digits.length > 3) out += `.${digits.slice(3, 6)}`;
  if (digits.length > 6) out += `.${digits.slice(6, 9)}`;
  if (digits.length > 9) out += `-${digits.slice(9, 11)}`;
  return out;
}

function formatCnpjDigits(digits: string): string {
  let out = digits.slice(0, 2);
  if (digits.length > 2) out += `.${digits.slice(2, 5)}`;
  if (digits.length > 5) out += `.${digits.slice(5, 8)}`;
  if (digits.length > 8) out += `/${digits.slice(8, 12)}`;
  if (digits.length > 12) out += `-${digits.slice(12, 14)}`;
  return out;
}

/** Máscara progressiva: até 11 dígitos vira CPF; acima, CNPJ. */
export function formatDocument(value: string): string {
  const digits = onlyDigits(value).slice(0, 14);
  return digits.length <= 11
    ? formatCpfDigits(digits)
    : formatCnpjDigits(digits);
}

export function isValidCpf(value: string): boolean {
  return cpfValid(onlyDigits(value));
}

export function isValidCnpj(value: string): boolean {
  return cnpjValid(onlyDigits(value));
}

/** Documento de pessoa (CPF ou CNPJ), vazio permitido. */
export function documentError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  const digits = onlyDigits(value);
  if (digits.length === 11) {
    return cpfValid(digits) ? "" : "CPF inválido: confira os dígitos.";
  }
  if (digits.length === 14) {
    return cnpjValid(digits) ? "" : "CNPJ inválido: confira os dígitos.";
  }
  return "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).";
}

/** CNPJ da imobiliária: vazio permitido; se preenchido precisa ser CNPJ válido. */
export function cnpjError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  const digits = onlyDigits(value);
  if (digits.length !== 14) return "Informe um CNPJ com 14 dígitos.";
  return cnpjValid(digits) ? "" : "CNPJ inválido: confira os dígitos.";
}

export function formatCep(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  return digits.length > 5
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
}

export function isValidCep(value: string): boolean {
  return onlyDigits(value).length === 8;
}

export function cepError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  return isValidCep(value) ? "" : "CEP incompleto: informe os 8 dígitos.";
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1)
    return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function dateError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  return isValidDate(value.trim())
    ? ""
    : "Data inválida: confira dia, mês e ano.";
}

/** Aceita dd/mm/aaaa e devolve ISO, ou "" quando a data não existe. */
export function parseDateBR(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return "";
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isValidDate(iso) ? iso : "";
}

export function formatTime(value: string): string {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}:${digits.slice(2)}`
    : digits;
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function timeError(value: string): string {
  if (!String(value ?? "").trim()) return "";
  return isValidTime(value)
    ? ""
    : "Horário inválido: use hh:mm, por exemplo 14:30.";
}

export function parsePercent(value: string): number | null {
  const clean = String(value ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace(",", ".");
  if (!clean) return 0;
  if (!/^-?\d+(\.\d{1,4})?$/.test(clean)) return null;
  const parsed = Number(clean);
  return Number.isFinite(parsed) ? parsed : null;
}

export function percentError(value: string, min = 0, max = 100): string {
  if (!String(value ?? "").trim()) return "";
  const parsed = parsePercent(value);
  if (parsed === null)
    return "Percentual inválido: use números, por exemplo 4,5.";
  if (parsed < min || parsed > max) return "Percentual fora do intervalo.";
  return "";
}

export function emailError(value: string): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text) ? "" : "E-mail inválido.";
}

/** Lê um valor em R$ (com ou sem separador de milhar) e devolve centavos. */
export function parseMoneyStrict(value: string): number | null {
  const clean = String(value ?? "")
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/\s/g, "");
  if (!clean) return null;
  let normalized = clean;
  if (/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean)) {
    normalized = clean.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d+(,\d{1,2})?$/.test(clean)) {
    normalized = clean.replace(",", ".");
  } else if (/^-?\d+\.\d{1,2}$/.test(clean)) {
    normalized = clean;
  } else {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
}
