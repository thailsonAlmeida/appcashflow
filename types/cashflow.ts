export type GamePhase = "RAT_RACE" | "FAST_TRACK";

export interface ProfessionCard {
  id: string;
  name: string;
  nameEn?: string;
  salary: number;
  savings: number;
  perChildExpense: number;
  expenses: {
    taxes: number;
    homeMortgage: number;
    schoolLoan: number;
    carLoan: number;
    creditCard: number;
    retailDebt: number;
    otherExpenses: number;
  };
  liabilities: {
    homeMortgage: number;
    schoolLoan: number;
    carLoan: number;
    creditCard: number;
    retailDebt: number;
  };
}

export interface DreamItem {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  descriptionEn?: string;
  cost: number;
  category: string;
}

export interface InterestItem {
  id: string;
  description: string;
  principal: number;
  cashFlow: number;
}

export interface StockAsset {
  id: string;
  symbol: string;
  description?: string;
  shares: number;
  costPerShare: number;
  dividendPerShare: number; // Dividendos ou juros mensais por ação/cota
}

export interface RealEstateAsset {
  id: string;
  description: string;
  downPayment: number;
  cost: number;
  mortgage: number;
  cashFlow: number;
}

export interface BusinessAsset {
  id: string;
  description: string;
  downPayment: number;
  cost: number;
  liability: number;
  cashFlow: number;
}

/** Compra a prazo de uma carta de Doidice (ex.: Lancha Nova). */
export interface InstallmentDebt {
  id: string;
  description: string;
  liability: number;
  monthlyPayment: number;
}

export interface FastTrackBusiness {
  id: string;
  description: string;
  cost: number;
  monthlyCashflow: number;
}

export type StandardDebtKey =
  | "homeMortgage"
  | "schoolLoan"
  | "carLoan"
  | "creditCard"
  | "retailDebt"
  | "bankLoans";

/** Marcação de rodada: cada jogador joga uma vez por rodada. */
export interface TurnState {
  round: number;
  skipUntil: number; // Última rodada sem jogar (Demitido); 0 = nenhuma
  charityUntil: number; // Última rodada com 1 ou 2 dados (Caridade); 0 = nenhuma
}

export interface TransactionLog {
  id: string;
  round?: number; // Ausente em registros anteriores à marcação de rodada
  timestamp: string;
  action: string;
  amount?: number;
  details: string;
  type: "income" | "expense" | "asset" | "debt" | "milestone" | "system";
}

export interface CashflowGameState {
  id: string;
  slotName: string;
  updatedAt: string;
  playerName: string;
  auditorName: string;
  phase: GamePhase;
  professionId: string;
  professionName: string;
  selectedDreamId: string;
  selectedDreamName: string;
  selectedDreamCost: number;

  // Ausente em partidas salvas antes da marcação de rodada
  turn?: TurnState;

  // Dinheiro em mãos disponível no momento (Caixa)
  cashOnHand: number;

  // Estado da Fase 1: Corrida dos Ratos
  ratRace: {
    salary: number;
    savings: number; // Economias originais anotadas no balanço
    childrenCount: number; // Máximo 3 filhos
    perChildCost: number;

    // Ingressos e Ativos
    interests: InterestItem[];
    stocks: StockAsset[];
    realEstates: RealEstateAsset[];
    businesses: BusinessAsset[];

    // Gastos Fixos Mensais
    expenses: {
      taxes: number;
      homeMortgage: number;
      schoolLoan: number;
      carLoan: number;
      creditCard: number;
      retailDebt: number;
      otherExpenses: number;
    };

    // Obrigações (Passivos)
    liabilities: {
      homeMortgage: number;
      schoolLoan: number;
      carLoan: number;
      creditCard: number;
      retailDebt: number;
      bankLoans: number; // Múltiplos de $1.000 (gera 10% nos gastos mensais)
    };

    // Compras a prazo; ausente em partidas salvas antes desse recurso
    installments?: InstallmentDebt[];
  };

  // Estado da Fase 2: Pista Rápida (Saída da Corrida dos Ratos)
  fastTrack: {
    passiveIncomeFromRatRace: number; // Ingresso passivo arredondado ao sair
    initialCashflowDayIncome: number; // Passivo x 100
    targetIncomeToWin: number; // Inicial + $50.000
    dreamPurchased: boolean;
    businesses: FastTrackBusiness[];
  };

  // Histórico de Auditoria
  history: TransactionLog[];
}

export interface ComputedRatRaceMetrics {
  interestIncome: number;
  dividendIncome: number;
  realEstateIncome: number;
  businessIncome: number;
  passiveIncome: number;
  totalIncome: number;
  childrenExpense: number;
  bankLoanExpense: number;
  totalExpenses: number;
  monthlyCashFlow: number;
  freedomPercentage: number;
  canExitRatRace: boolean;
  totalAssetsCost: number;
  totalLiabilities: number;
}

export interface ComputedFastTrackMetrics {
  businessesCashflow: number;
  currentCashflowDayIncome: number;
  cashflowGainProgress: number;
  cashflowGainPercentage: number;
  remainingToWinByCashflow: number;
  hasWonByCashflow: boolean;
  hasWonByDream: boolean;
  hasWonGame: boolean;
}

