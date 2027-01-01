// Regras dos campos de lançamento: um campo vazio nunca vale como zero

export const hasText = (value: string) => value.trim() !== "";

export const isFilled = (value: string) =>
  hasText(value) && Number.isFinite(Number(value));

export const isPositive = (value: string) =>
  isFilled(value) && Number(value) > 0;

export const isNotNegative = (value: string) =>
  isFilled(value) && Number(value) >= 0;

/**
 * "17.000", como vem impresso na carta, vale 17000 e não 17.
 * Centavos e frações ("12.50", "0.125") ficam como estão.
 */
export const withoutThousandsDots = (value: string) =>
  /^-?[1-9]\d*(\.\d{3})+$/.test(value) ? value.replaceAll(".", "") : value;

export const isWholeQuantity = (value: string) =>
  isPositive(value) && Number.isInteger(Number(value));
