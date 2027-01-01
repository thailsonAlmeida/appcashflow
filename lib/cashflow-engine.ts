import {
  CashflowGameState,
  ComputedFastTrackMetrics,
  ComputedRatRaceMetrics,
  ProfessionCard,
} from "@/types/cashflow";
import { PROFESSIONS } from "@/constants/professions";
import { DREAMS } from "@/constants/dreams";

let currencyLocale = "pt-BR";

/** Mantém os separadores de milhar de acordo com o idioma escolhido. */
export function setCurrencyLocale(language: "pt" | "en") {
  currencyLocale = language === "en" ? "en-US" : "pt-BR";
}

export function formatCurrency(value: number): string {
  // Centavos só aparecem quando existem (ex.: preço por ação após um split)
  const absVal = Math.round(Math.abs(value) * 100) / 100;
  const isNegative = value < 0 && absVal > 0;
  const formatted = absVal.toLocaleString(currencyLocale, {
    minimumFractionDigits: Number.isInteger(absVal) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return isNegative ? `-$ ${formatted}` : `$ ${formatted}`;
}

/** Com "+" nos positivos; o "-" dos negativos já vem da formatação */
export const formatSigned = (value: number) =>
  `${value >= 0 ? "+" : ""}${formatCurrency(value)}`;

export function createInitialGameState(
  profession: ProfessionCard = PROFESSIONS[0],
  playerName = "Jogador 1",
  auditorName = "",
  timestamp = "2026-01-01T00:00:00.000Z",
  language: "pt" | "en" = "pt"
): CashflowGameState {
  const defaultDream = DREAMS[1];

  // Regra do jogo: cada jogador começa com as Economias da carta mais um
  // Fluxo de Caixa Mensal em dinheiro
  const monthlyCashFlow =
    profession.salary -
    Object.values(profession.expenses).reduce((acc, v) => acc + v, 0);
  const startingCash = profession.savings + monthlyCashFlow;

  return {
    id: `game_default_${profession.id}`,
    slotName: `${playerName} - ${profession.name}`,
    updatedAt: timestamp,
    playerName,
    auditorName,
    phase: "RAT_RACE",
    professionId: profession.id,
    professionName: profession.name,
    selectedDreamId: defaultDream.id,
    selectedDreamName: defaultDream.name,
    selectedDreamCost: defaultDream.cost,
    turn: { round: 1, skipUntil: 0, charityUntil: 0 },
    cashOnHand: startingCash,
    ratRace: {
      salary: profession.salary,
      savings: profession.savings,
      childrenCount: 0,
      perChildCost: profession.perChildExpense,
      interests: [],
      stocks: [],
      realEstates: [],
      businesses: [],
      installments: [],
      expenses: { ...profession.expenses },
      liabilities: {
        ...profession.liabilities,
        bankLoans: 0,
      },
    },
    fastTrack: {
      passiveIncomeFromRatRace: 0,
      initialCashflowDayIncome: 0,
      targetIncomeToWin: 50000,
      dreamPurchased: false,
      businesses: [],
    },
    history: [
      {
        id: `log_init_${profession.id}`,
        round: 1,
        timestamp,
        action: language === "en" ? "Game Started" : "Início de Partida",
        amount: startingCash,
        details:
          language === "en"
            ? `Profession: ${profession.nameEn ?? profession.name} | Savings ${formatCurrency(profession.savings)} + Monthly Cash Flow ${formatCurrency(monthlyCashFlow)}`
            : `Profissão: ${profession.name} | Economias ${formatCurrency(profession.savings)} + Fluxo de Caixa Mensal ${formatCurrency(monthlyCashFlow)}`,
        type: "system",
      },
    ],
  };
}

export function calculateRatRaceMetrics(
  state: CashflowGameState
): ComputedRatRaceMetrics {
  const { ratRace } = state;

  const interestIncome = ratRace.interests.reduce(
    (acc, item) => acc + (Number(item.cashFlow) || 0),
    0
  );

  const dividendIncome = ratRace.stocks.reduce(
    (acc, stock) =>
      acc + (Number(stock.shares) || 0) * (Number(stock.dividendPerShare) || 0),
    0
  );

  const realEstateIncome = ratRace.realEstates.reduce(
    (acc, item) => acc + (Number(item.cashFlow) || 0),
    0
  );

  const businessIncome = ratRace.businesses.reduce(
    (acc, item) => acc + (Number(item.cashFlow) || 0),
    0
  );

  const passiveIncome =
    interestIncome + dividendIncome + realEstateIncome + businessIncome;

  const totalIncome = (Number(ratRace.salary) || 0) + passiveIncome;

  const childrenExpense =
    (Number(ratRace.childrenCount) || 0) * (Number(ratRace.perChildCost) || 0);

  const bankLoanExpense = Math.round(
    (Number(ratRace.liabilities.bankLoans) || 0) * 0.1
  );

  const fixedExpenses =
    (Number(ratRace.expenses.taxes) || 0) +
    (Number(ratRace.expenses.homeMortgage) || 0) +
    (Number(ratRace.expenses.schoolLoan) || 0) +
    (Number(ratRace.expenses.carLoan) || 0) +
    (Number(ratRace.expenses.creditCard) || 0) +
    (Number(ratRace.expenses.retailDebt) || 0) +
    (Number(ratRace.expenses.otherExpenses) || 0);

  const installments = ratRace.installments ?? [];
  const installmentsExpense = installments.reduce(
    (acc, item) => acc + (Number(item.monthlyPayment) || 0),
    0
  );

  const totalExpenses =
    fixedExpenses + installmentsExpense + childrenExpense + bankLoanExpense;

  const monthlyCashFlow = totalIncome - totalExpenses;

  const canExitRatRace = passiveIncome > totalExpenses;

  // 100% só aparece quando já é possível sair (passivo MAIOR que os gastos)
  const freedomPercentage =
    canExitRatRace || totalExpenses <= 0
      ? 100
      : Math.min(99, Math.max(0, Math.floor((passiveIncome / totalExpenses) * 100)));

  const stocksValue = ratRace.stocks.reduce(
    (acc, s) => acc + (Number(s.shares) || 0) * (Number(s.costPerShare) || 0),
    0
  );
  const interestsValue = ratRace.interests.reduce(
    (acc, i) => acc + (Number(i.principal) || 0),
    0
  );
  const realEstateValue = ratRace.realEstates.reduce(
    (acc, r) => acc + (Number(r.cost) || 0),
    0
  );
  const businessValue = ratRace.businesses.reduce(
    (acc, b) => acc + (Number(b.cost) || 0),
    0
  );

  // As Economias são pagas em dinheiro no início e apagadas da ficha,
  // então não entram no total de ativos (evita contar o mesmo dinheiro duas vezes)
  const totalAssetsCost =
    stocksValue +
    interestsValue +
    realEstateValue +
    businessValue;

  const realEstateMortgages = ratRace.realEstates.reduce(
    (acc, r) => acc + (Number(r.mortgage) || 0),
    0
  );
  const businessLiabilities = ratRace.businesses.reduce(
    (acc, b) => acc + (Number(b.liability) || 0),
    0
  );

  const totalLiabilities =
    (Number(ratRace.liabilities.homeMortgage) || 0) +
    (Number(ratRace.liabilities.schoolLoan) || 0) +
    (Number(ratRace.liabilities.carLoan) || 0) +
    (Number(ratRace.liabilities.creditCard) || 0) +
    (Number(ratRace.liabilities.retailDebt) || 0) +
    (Number(ratRace.liabilities.bankLoans) || 0) +
    installments.reduce((acc, i) => acc + (Number(i.liability) || 0), 0) +
    realEstateMortgages +
    businessLiabilities;

  return {
    interestIncome,
    dividendIncome,
    realEstateIncome,
    businessIncome,
    passiveIncome,
    totalIncome,
    childrenExpense,
    bankLoanExpense,
    totalExpenses,
    monthlyCashFlow,
    freedomPercentage,
    canExitRatRace,
    totalAssetsCost,
    totalLiabilities,
  };
}

export function calculateFastTrackMetrics(
  state: CashflowGameState
): ComputedFastTrackMetrics {
  const { fastTrack } = state;

  const businessesCashflow = fastTrack.businesses.reduce(
    (acc, b) => acc + (Number(b.monthlyCashflow) || 0),
    0
  );

  const currentCashflowDayIncome =
    (Number(fastTrack.initialCashflowDayIncome) || 0) + businessesCashflow;

  const cashflowGainProgress = businessesCashflow;
  const cashflowGainPercentage = Math.min(
    100,
    Math.max(0, Math.round((businessesCashflow / 50000) * 100))
  );
  const remainingToWinByCashflow = Math.max(0, 50000 - businessesCashflow);

  const hasWonByCashflow = businessesCashflow >= 50000;
  const hasWonByDream = Boolean(fastTrack.dreamPurchased);
  const hasWonGame = hasWonByCashflow || hasWonByDream;

  return {
    businessesCashflow,
    currentCashflowDayIncome,
    cashflowGainProgress,
    cashflowGainPercentage,
    remainingToWinByCashflow,
    hasWonByCashflow,
    hasWonByDream,
    hasWonGame,
  };
}

/**
 * Conforme a ficha `saida-corrida-dos-ratos.jpeg`:
 * "Seu Ingresso Passivo (do outro lado) - Aproxime-o a Milhares de Dólares"
 * Multiplicador de Compra: x 100
 */
export function calculateFastTrackTransition(passiveIncome: number): {
  roundedPassiveIncome: number;
  initialCashflowDayIncome: number;
  targetIncomeToWin: number;
} {
  const roundedPassiveIncome = Math.round(passiveIncome / 1000) * 1000;
  const effectivePassive =
    roundedPassiveIncome > 0 ? roundedPassiveIncome : passiveIncome;
  const initialCashflowDayIncome = effectivePassive * 100;
  const targetIncomeToWin = initialCashflowDayIncome + 50000;

  return {
    roundedPassiveIncome: effectivePassive,
    initialCashflowDayIncome,
    targetIncomeToWin,
  };
}
