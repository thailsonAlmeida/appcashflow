// Regras dos campos de lançamento: um campo vazio nunca vale como zero

export const hasText = (value: string) => value.trim() !== "";

export const isFilled = (value: string) =>
  hasText(value) && Number.isFinite(Number(value));

export const isPositive = (value: string) =>
  isFilled(value) && Number(value) > 0;

export const isNotNegative = (value: string) =>
  isFilled(value) && Number(value) >= 0;

export const isWholeQuantity = (value: string) =>
  isPositive(value) && Number.isInteger(Number(value));
