// Confere o formato de uma ficha antes de usá-la: um arquivo incompleto
// quebraria a tela e, por ficar salvo, impediria o app de abrir
import { CashflowGameState } from "@/types/cashflow";

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const hasNumbers = (v: unknown, keys: string[]) =>
  isObject(v) && keys.every((key) => Number.isFinite(v[key]));

const hasStrings = (v: unknown, keys: string[]) =>
  isObject(v) && keys.every((key) => typeof v[key] === "string");

const isListOf = (v: unknown, strings: string[], numbers: string[]) =>
  Array.isArray(v) &&
  v.every((item) => hasStrings(item, strings) && hasNumbers(item, numbers));

const EXPENSES = [
  "taxes",
  "homeMortgage",
  "schoolLoan",
  "carLoan",
  "creditCard",
  "retailDebt",
  "otherExpenses",
];

const LIABILITIES = [
  "homeMortgage",
  "schoolLoan",
  "carLoan",
  "creditCard",
  "retailDebt",
  "bankLoans",
];

export function isValidGameState(value: unknown): value is CashflowGameState {
  if (!isObject(value)) return false;
  const { ratRace, fastTrack, history, phase, turn } = value;
  return (
    hasStrings(value, [
      "id",
      "slotName",
      "playerName",
      "auditorName",
      "professionId",
      "professionName",
      "selectedDreamId",
      "selectedDreamName",
    ]) &&
    hasNumbers(value, ["cashOnHand", "selectedDreamCost"]) &&
    (phase === "RAT_RACE" || phase === "FAST_TRACK") &&
    // Partidas antigas não têm rodada marcada
    (turn === undefined ||
      (hasNumbers(turn, ["round", "skipUntil", "charityUntil"]) &&
        Number((turn as Json).round) >= 1)) &&
    isObject(ratRace) &&
    hasNumbers(ratRace, ["salary", "savings", "childrenCount", "perChildCost"]) &&
    hasNumbers(ratRace.expenses, EXPENSES) &&
    hasNumbers(ratRace.liabilities, LIABILITIES) &&
    isListOf(ratRace.interests, ["id", "description"], ["principal", "cashFlow"]) &&
    isListOf(
      ratRace.stocks,
      ["id", "symbol"],
      ["shares", "costPerShare", "dividendPerShare"]
    ) &&
    isListOf(
      ratRace.realEstates,
      ["id", "description"],
      ["cost", "mortgage", "cashFlow"]
    ) &&
    isListOf(
      ratRace.businesses,
      ["id", "description"],
      ["cost", "liability", "cashFlow"]
    ) &&
    // Partidas antigas não têm compras a prazo
    (ratRace.installments === undefined ||
      isListOf(
        ratRace.installments,
        ["id", "description"],
        ["liability", "monthlyPayment"]
      )) &&
    isObject(fastTrack) &&
    hasNumbers(fastTrack, [
      "passiveIncomeFromRatRace",
      "initialCashflowDayIncome",
      "targetIncomeToWin",
    ]) &&
    isListOf(
      fastTrack.businesses,
      ["id", "description"],
      ["cost", "monthlyCashflow"]
    ) &&
    isListOf(history, ["id", "timestamp", "action", "details"], [])
  );
}

export const parseGameState = (value: unknown) =>
  isValidGameState(value) ? value : null;

export const parseSavedSlots = (value: unknown) =>
  Array.isArray(value) ? value.filter(isValidGameState) : null;
