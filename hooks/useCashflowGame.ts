"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { toast } from "sonner";
import {
  BusinessAsset,
  CashflowGameState,
  FastTrackBusiness,
  InstallmentDebt,
  InterestItem,
  RealEstateAsset,
  StandardDebtKey,
  StockAsset,
  TransactionLog,
} from "@/types/cashflow";
import {
  getProfessionById,
  getProfessionName,
} from "@/constants/professions";
import { getDreamById, getDreamName } from "@/constants/dreams";
import { useLanguage } from "@/context/LanguageContext";
import {
  calculateFastTrackMetrics,
  calculateFastTrackTransition,
  calculateRatRaceMetrics,
  createInitialGameState,
  formatCurrency,
  formatSigned,
} from "@/lib/cashflow-engine";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import {
  afterCharity,
  afterDownsized,
  getTurn,
  moveToRound,
} from "@/lib/turns";
import {
  isValidGameState,
  parseGameState,
  parseSavedSlots,
} from "@/lib/game-state-validation";

const ACTIVE_GAME_STORAGE_KEY = "cashflow_active_game_v1";
const SAVED_SLOTS_STORAGE_KEY = "cashflow_saved_slots_v1";
const MAX_UNDO_STEPS = 20;

const DEBT_LABELS: Record<StandardDebtKey, [pt: string, en: string]> = {
  homeMortgage: ["Hipoteca da Casa", "Home Mortgage"],
  schoolLoan: ["Dívida Colégio", "School Loan"],
  carLoan: ["Empréstimo do Automóvel", "Car Loan"],
  creditCard: ["Cartão de Crédito", "Credit Card"],
  retailDebt: ["Dívidas Casas Comerciais", "Retail Debt"],
  bankLoans: ["Empréstimo do Banco", "Bank Loan"],
};

const DEFAULT_PLAYER_NAME = { pt: "Jogador 1", en: "Player 1" };

export function useCashflowGame() {
  const { language } = useLanguage();
  // Avisos e histórico saem no idioma ativo
  const tr = useCallback(
    (pt: string, en: string) => (language === "en" ? en : pt),
    [language]
  );

  const {
    value: gameState,
    setValue: setGameState,
    isHydrated,
  } = useLocalStorage<CashflowGameState>(
    ACTIVE_GAME_STORAGE_KEY,
    createInitialGameState(),
    parseGameState
  );

  const { value: savedSlots, setValue: setSavedSlots } = useLocalStorage<
    CashflowGameState[]
  >(SAVED_SLOTS_STORAGE_KEY, [], parseSavedSlots);

  const [undoStack, setUndoStack] = useState<CashflowGameState[]>([]);

  // Partida ainda intocada acompanha o idioma (nome padrão e primeiro registro)
  useEffect(() => {
    if (!isHydrated) return;
    setGameState((prev) => {
      const other = language === "en" ? "pt" : "en";
      if (
        prev.history.length !== 1 ||
        !prev.history[0].id.startsWith("log_init_") ||
        prev.playerName !== DEFAULT_PLAYER_NAME[other]
      ) {
        return prev;
      }
      const fresh = createInitialGameState(
        getProfessionById(prev.professionId),
        DEFAULT_PLAYER_NAME[language],
        prev.auditorName,
        prev.updatedAt,
        language
      );
      return {
        ...prev,
        playerName: fresh.playerName,
        slotName: fresh.slotName,
        history: fresh.history,
      };
    });
  }, [language, isHydrated, setGameState]);

  // Métricas calculadas em tempo real (Heurística 1 de Nielsen)
  const ratRaceMetrics = useMemo(
    () => calculateRatRaceMetrics(gameState),
    [gameState]
  );

  const fastTrackMetrics = useMemo(
    () => calculateFastTrackMetrics(gameState),
    [gameState]
  );

  // Helper interno para atualizar estado gravando no Undo Stack e no Histórico
  const commitState = useCallback(
    (
      updater: (prev: CashflowGameState) => CashflowGameState,
      logEntry?: Omit<TransactionLog, "id" | "timestamp">,
      undoable = true
    ) => {
      setGameState((prev) => {
        if (undoable) {
          // O React pode chamar este updater duas vezes: não empilha o mesmo estado
          setUndoStack((stack) =>
            stack[0] === prev
              ? stack
              : [prev, ...stack.slice(0, MAX_UNDO_STEPS - 1)]
          );
        }
        const next = updater(prev);
        const now = new Date().toISOString();

        const updatedHistory = logEntry
          ? [
              {
                id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                timestamp: now,
                round: getTurn(next).round,
                ...logEntry,
              },
              ...next.history.slice(0, 99),
            ]
          : next.history;

        return {
          ...next,
          updatedAt: now,
          history: updatedHistory,
        };
      });
    },
    [setGameState]
  );

  // Heurística 3: Desfazer última ação (Undo)
  const undo = useCallback(() => {
    if (undoStack.length === 0) {
      toast.info(
        tr("Não há ações anteriores para desfazer.", "Nothing left to undo.")
      );
      return;
    }
    const [previousState, ...rest] = undoStack;
    setUndoStack(rest);
    setGameState((current) =>
      // Nomes digitados não entram no histórico de desfazer, então são preservados
      current.id === previousState.id
        ? {
            ...previousState,
            playerName: current.playerName,
            auditorName: current.auditorName,
          }
        : previousState
    );
    toast.info(tr("Ação desfeita", "Action undone"), {
      description: tr(
        "O balanço retornou ao estado anterior.",
        "Your sheet is back to the previous state."
      ),
    });
  }, [undoStack, setGameState, tr]);

  // Atualização de Perfil (Jogador e Auditor)
  const updateProfile = useCallback(
    (data: { playerName?: string; auditorName?: string }) => {
      commitState(
        (prev) => ({
          ...prev,
          playerName: data.playerName ?? prev.playerName,
          auditorName: data.auditorName ?? prev.auditorName,
          slotName: `${data.playerName ?? prev.playerName} - ${prev.professionName}`,
        }),
        undefined,
        false
      );
    },
    [commitState]
  );

  // Seleção de Carta de Profissão (Heurística 6: Reconhecimento em vez de lembrança)
  const selectProfession = useCallback(
    (professionId: string, resetProgress = true) => {
      const card = getProfessionById(professionId);
      commitState(
        (prev) => {
          if (resetProgress) {
            const fresh = createInitialGameState(
              card,
              prev.playerName,
              prev.auditorName,
              new Date().toISOString(),
              language
            );
            return {
              ...fresh,
              id: `game_${Date.now()}`,
              selectedDreamId: prev.selectedDreamId,
              selectedDreamName: prev.selectedDreamName,
              selectedDreamCost: prev.selectedDreamCost,
            };
          }
          return {
            ...prev,
            professionId: card.id,
            professionName: card.name,
            slotName: `${prev.playerName} - ${card.name}`,
            ratRace: {
              ...prev.ratRace,
              salary: card.salary,
              savings: card.savings,
              perChildCost: card.perChildExpense,
              expenses: { ...card.expenses },
              liabilities: {
                ...card.liabilities,
                bankLoans: prev.ratRace.liabilities.bankLoans,
              },
            },
          };
        },
        {
          action: tr("Carta de Profissão Selecionada", "Profession Card Selected"),
          amount: card.salary,
          details: tr(
            `Profissão alterada para ${card.name} (Salário: ${formatCurrency(card.salary)})`,
            `Profession changed to ${getProfessionName(card.id, "en")} (Salary: ${formatCurrency(card.salary)})`
          ),
          type: "system",
        }
      );
      const startingCash = createInitialGameState(card).cashOnHand;
      toast.success(
        tr(
          `Profissão definida: ${card.name}`,
          `Profession set: ${getProfessionName(card.id, "en")}`
        ),
        {
          description: tr(
            `Salário: ${formatCurrency(card.salary)} | Caixa Inicial: ${formatCurrency(startingCash)}`,
            `Salary: ${formatCurrency(card.salary)} | Starting Cash: ${formatCurrency(startingCash)}`
          ),
        }
      );
    },
    [commitState, language, tr]
  );

  // Seleção de Sonho
  const selectDream = useCallback(
    (dreamId: string, customName?: string, customCost?: number) => {
      const dream = getDreamById(dreamId);
      const finalName = customName?.trim() || dream.name;
      const finalCost =
        typeof customCost === "number" && customCost > 0
          ? customCost
          : dream.cost;

      commitState(
        (prev) => ({
          ...prev,
          selectedDreamId: dream.id,
          selectedDreamName: finalName,
          selectedDreamCost: finalCost,
        }),
        {
          action: tr("Sonho Selecionado", "Dream Selected"),
          amount: finalCost,
          details: `${tr("Sonho", "Dream")}: ${getDreamName(dream.id, finalName, language)} (${formatCurrency(finalCost)})`,
          type: "system",
        }
      );
      toast.success(
        `${tr("Sonho escolhido", "Dream chosen")}: ${getDreamName(dream.id, finalName, language)}`
      );
    },
    [commitState, language, tr]
  );

  // Dia de Pagamento (Payday) - Corrida dos Ratos ou Pista Rápida
  const receivePayday = useCallback(() => {
    if (gameState.phase === "RAT_RACE") {
      const amount = ratRaceMetrics.monthlyCashFlow;
      if (gameState.cashOnHand + amount < 0) {
        toast.error(
          tr(
            "Caixa insuficiente para o fluxo negativo",
            "Not enough cash for your negative cash flow"
          ),
          {
            description: tr(
              `Faltam ${formatCurrency(-(gameState.cashOnHand + amount))}. Pegue um empréstimo no banco.`,
              `You are ${formatCurrency(-(gameState.cashOnHand + amount))} short. Take a bank loan.`
            ),
          }
        );
        return;
      }
      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + amount,
        }),
        {
          action: tr("Dia de Pagamento (Payday)", "Payday"),
          amount,
          details:
            amount >= 0
              ? tr(
                  `Recebeu fluxo de caixa mensal de ${formatCurrency(amount)}`,
                  `Collected monthly cash flow of ${formatCurrency(amount)}`
                )
              : tr(
                  `Fluxo negativo descontado: ${formatCurrency(amount)}`,
                  `Negative cash flow charged: ${formatCurrency(amount)}`
                ),
          type: amount >= 0 ? "income" : "expense",
        }
      );

      if (amount >= 0) {
        toast.success(
          `${tr("Dia de Pagamento!", "Payday!")} +${formatCurrency(amount)}`,
          {
            description: `${tr("Novo saldo em caixa", "New cash balance")}: ${formatCurrency(gameState.cashOnHand + amount)}`,
          }
        );
      } else {
        toast.warning(
          `${tr("Payday Negativo", "Negative Payday")}: ${formatCurrency(amount)}`,
          {
            description: tr(
              "Valor descontado do caixa.",
              "Amount taken from your cash."
            ),
          }
        );
      }
    } else {
      if (gameState.fastTrack.initialCashflowDayIncome <= 0) {
        toast.info(
          tr(
            "Modo prévia: saia da Corrida dos Ratos para receber.",
            "Preview mode: leave the Rat Race to collect."
          )
        );
        return;
      }
      const amount = fastTrackMetrics.currentCashflowDayIncome;
      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + amount,
        }),
        {
          action: tr("Dia de Cashflow (Pista Rápida)", "Cash Flow Day (Fast Track)"),
          amount,
          details: tr(
            `Recebeu ${formatCurrency(amount)} na Pista Rápida`,
            `Collected ${formatCurrency(amount)} on the Fast Track`
          ),
          type: "income",
        }
      );
      toast.success(
        `${tr("Dia de Cashflow!", "Cash Flow Day!")} +${formatCurrency(amount)}`,
        {
          description: `${tr("Novo saldo em caixa", "New cash balance")}: ${formatCurrency(gameState.cashOnHand + amount)}`,
        }
      );
    }
  }, [
    gameState.phase,
    gameState.cashOnHand,
    gameState.fastTrack.initialCashflowDayIncome,
    ratRaceMetrics,
    fastTrackMetrics,
    commitState,
    tr,
  ]);

  // Ajuste avulso de caixa (Doidices/Caprichos, bônus, presentes, etc.)
  const adjustCash = useCallback(
    (
      amount: number,
      mode: "add" | "subtract" | "set",
      reason = tr("Ajuste de Caixa", "Cash Adjustment")
    ) => {
      const cleanAmount = Math.round(Math.abs(amount));
      if (cleanAmount === 0 && mode !== "set") return;

      if (mode === "subtract" && gameState.cashOnHand < cleanAmount) {
        toast.error(
          tr("Saldo em caixa insuficiente!", "Not enough cash!"),
          {
            description: tr(
              `Você precisa de ${formatCurrency(cleanAmount)}, mas possui ${formatCurrency(gameState.cashOnHand)}. Contrate um empréstimo bancário se necessário.`,
              `You need ${formatCurrency(cleanAmount)} but have ${formatCurrency(gameState.cashOnHand)}. Take a bank loan if needed.`
            ),
          }
        );
        return false;
      }

      commitState(
        (prev) => {
          const nextCash =
            mode === "add"
              ? prev.cashOnHand + cleanAmount
              : mode === "subtract"
              ? prev.cashOnHand - cleanAmount
              : cleanAmount;

          return {
            ...prev,
            cashOnHand: nextCash,
          };
        },
        {
          action: reason,
          amount: mode === "subtract" ? -cleanAmount : cleanAmount,
          details:
            mode === "add"
              ? `${tr("Entrada no caixa", "Cash in")}: +${formatCurrency(cleanAmount)} (${reason})`
              : mode === "subtract"
              ? `${tr("Saída do caixa", "Cash out")}: -${formatCurrency(cleanAmount)} (${reason})`
              : `${tr("Caixa ajustado para", "Cash set to")} ${formatCurrency(cleanAmount)} (${reason})`,
          type: mode === "subtract" ? "expense" : "income",
        }
      );

      toast.success(reason, {
        description:
          mode === "add"
            ? `+${formatCurrency(cleanAmount)} ${tr("adicionado ao caixa.", "added to cash.")}`
            : mode === "subtract"
            ? `-${formatCurrency(cleanAmount)} ${tr("pago do caixa.", "paid from cash.")}`
            : `${tr("Caixa definido para", "Cash set to")} ${formatCurrency(cleanAmount)}.`,
      });
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  // Empréstimo Bancário (Múltiplos de $1.000 -> gera 10% nos gastos mensais)
  const takeBankLoan = useCallback(
    (amount: number) => {
      const loanAmount = Math.round(amount);
      if (loanAmount <= 0) return;
      if (loanAmount % 1000 !== 0) {
        toast.error(
          tr(
            "Empréstimos são em múltiplos de $ 1.000",
            "Loans come in multiples of $1,000"
          )
        );
        return;
      }

      const monthlyInterest = Math.round(loanAmount * 0.1);

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + loanAmount,
          ratRace: {
            ...prev.ratRace,
            liabilities: {
              ...prev.ratRace.liabilities,
              bankLoans: prev.ratRace.liabilities.bankLoans + loanAmount,
            },
          },
        }),
        {
          action: tr("Empréstimo Bancário", "Bank Loan"),
          amount: loanAmount,
          details: tr(
            `Pegou ${formatCurrency(loanAmount)} no banco (+${formatCurrency(monthlyInterest)}/mês nos gastos)`,
            `Borrowed ${formatCurrency(loanAmount)} from the bank (+${formatCurrency(monthlyInterest)}/mo in expenses)`
          ),
          type: "debt",
        }
      );

      toast.warning(
        tr(
          `Empréstimo de ${formatCurrency(loanAmount)} contratado`,
          `${formatCurrency(loanAmount)} loan taken`
        ),
        {
          description: tr(
            `+${formatCurrency(loanAmount)} no caixa | +${formatCurrency(monthlyInterest)}/mês em gastos com banco.`,
            `+${formatCurrency(loanAmount)} cash | +${formatCurrency(monthlyInterest)}/mo bank expense.`
          ),
        }
      );
    },
    [commitState, tr]
  );

  // Quitar ou Amortizar Dívidas
  const payOffDebt = useCallback(
    (debtKey: StandardDebtKey, customAmount?: number) => {
      const currentDebt = gameState.ratRace.liabilities[debtKey];
      if (currentDebt <= 0) {
        toast.info(
          tr("Esta dívida já está quitada!", "This debt is already paid off!")
        );
        return false;
      }

      const amountToPay =
        debtKey === "bankLoans" && customAmount !== undefined
          ? Math.min(currentDebt, Math.round(customAmount))
          : currentDebt;

      if (
        amountToPay <= 0 ||
        (amountToPay < currentDebt && amountToPay % 1000 !== 0)
      ) {
        toast.error(
          tr(
            "Amortize o banco em múltiplos de $ 1.000",
            "Repay the bank in multiples of $1,000"
          )
        );
        return false;
      }

      if (gameState.cashOnHand < amountToPay) {
        toast.error(
          tr(
            "Caixa insuficiente para quitar esta dívida",
            "Not enough cash to pay this debt"
          ),
          {
            description: `${tr("Necessário", "Needed")}: ${formatCurrency(amountToPay)} | ${tr("Seu Caixa", "Your Cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const label = tr(...DEBT_LABELS[debtKey]);

      commitState(
        (prev) => {
          const remainingDebt = prev.ratRace.liabilities[debtKey] - amountToPay;
          const updatedExpenses = { ...prev.ratRace.expenses };

          // Quando uma dívida fixa (hipoteca, colégio, carro, cartão, lojas) é 100% quitada, seu gasto mensal zera
          if (debtKey !== "bankLoans" && remainingDebt <= 0) {
            updatedExpenses[debtKey] = 0;
          }

          return {
            ...prev,
            cashOnHand: prev.cashOnHand - amountToPay,
            ratRace: {
              ...prev.ratRace,
              expenses: updatedExpenses,
              liabilities: {
                ...prev.ratRace.liabilities,
                [debtKey]: Math.max(0, remainingDebt),
              },
            },
          };
        },
        {
          action: `${tr("Pagamento", "Payment")}: ${label}`,
          amount: -amountToPay,
          details: tr(
            `Pagou ${formatCurrency(amountToPay)} de ${label}`,
            `Paid ${formatCurrency(amountToPay)} on ${label}`
          ),
          type: "debt",
        }
      );

      toast.success(tr(`${label} paga!`, `${label} paid!`), {
        description: tr(
          `-${formatCurrency(amountToPay)} do caixa. Seu Fluxo de Caixa Mensal aumentou!`,
          `-${formatCurrency(amountToPay)} from cash. Your Monthly Cash Flow went up!`
        ),
      });
      return true;
    },
    [gameState.ratRace.liabilities, gameState.cashOnHand, commitState, tr]
  );

  // Carta de Doidice a prazo: a entrada sai do caixa, o saldo vai para as
  // obrigações e a parcela para os gastos mensais
  const buyOnInstallments = useCallback(
    (data: Omit<InstallmentDebt, "id"> & { downPayment: number }) => {
      const downPayment = Math.round(data.downPayment);
      const item: InstallmentDebt = {
        id: `inst_${Date.now()}`,
        description: data.description.trim(),
        liability: Math.round(data.liability),
        monthlyPayment: Math.round(data.monthlyPayment),
      };

      if (gameState.cashOnHand < downPayment) {
        toast.error(
          tr(
            "Caixa insuficiente para a entrada!",
            "Not enough cash for the down payment!"
          ),
          {
            description: tr(
              `Faltam ${formatCurrency(downPayment - gameState.cashOnHand)}. Pegue um empréstimo no banco.`,
              `You are ${formatCurrency(downPayment - gameState.cashOnHand)} short. Take a bank loan.`
            ),
          }
        );
        return false;
      }

      const effect = tr(
        `+${formatCurrency(item.liability)} em obrigações | +${formatCurrency(item.monthlyPayment)}/mês nos gastos`,
        `+${formatCurrency(item.liability)} in liabilities | +${formatCurrency(item.monthlyPayment)}/mo in expenses`
      );

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand - downPayment,
          ratRace: {
            ...prev.ratRace,
            installments: [...(prev.ratRace.installments ?? []), item],
          },
        }),
        {
          action: `${tr("Compra a prazo", "Installment Purchase")}: ${item.description}`,
          amount: -downPayment,
          details: `${tr("Entrada", "Down payment")}: ${formatCurrency(downPayment)} | ${effect}`,
          type: "debt",
        }
      );

      toast.warning(
        `${tr("Compra a prazo", "Installment purchase")}: ${item.description}`,
        { description: effect }
      );
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  const payOffInstallment = useCallback(
    (id: string) => {
      const target = gameState.ratRace.installments?.find((i) => i.id === id);
      if (!target) return false;

      if (gameState.cashOnHand < target.liability) {
        toast.error(
          tr(
            "Caixa insuficiente para quitar esta dívida",
            "Not enough cash to pay this debt"
          ),
          {
            description: `${tr("Necessário", "Needed")}: ${formatCurrency(target.liability)} | ${tr("Seu Caixa", "Your Cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand - target.liability,
          ratRace: {
            ...prev.ratRace,
            installments: prev.ratRace.installments?.filter((i) => i.id !== id),
          },
        }),
        {
          action: `${tr("Pagamento", "Payment")}: ${target.description}`,
          amount: -target.liability,
          details: tr(
            `Quitou ${formatCurrency(target.liability)} de ${target.description} (-${formatCurrency(target.monthlyPayment)}/mês nos gastos)`,
            `Paid off ${formatCurrency(target.liability)} on ${target.description} (-${formatCurrency(target.monthlyPayment)}/mo in expenses)`
          ),
          type: "debt",
        }
      );

      toast.success(
        `${tr("Dívida quitada", "Debt paid off")}: ${target.description}`,
        {
          description: tr(
            `-${formatCurrency(target.liability)} do caixa. Seu Fluxo de Caixa Mensal aumentou!`,
            `-${formatCurrency(target.liability)} from cash. Your Monthly Cash Flow went up!`
          ),
        }
      );
      return true;
    },
    [gameState.ratRace.installments, gameState.cashOnHand, commitState, tr]
  );

  // Gerenciamento de Filhos (Heurística 5: Limite máximo de 3 filhos conforme regra do jogo)
  const addChild = useCallback(() => {
    if (gameState.ratRace.childrenCount >= 3) {
      toast.warning(
        tr("Limite de 3 filhos atingido!", "Limit of 3 children reached!"),
        {
          description: tr(
            "Pelas regras do Cashflow, o máximo são 3 filhos.",
            "Cashflow rules allow at most 3 children."
          ),
        }
      );
      return false;
    }

    commitState(
      (prev) => ({
        ...prev,
        ratRace: {
          ...prev.ratRace,
          childrenCount: Math.min(3, prev.ratRace.childrenCount + 1),
        },
      }),
      {
        action: tr("Nascimento de Filho (+1)", "New Baby (+1)"),
        amount: -gameState.ratRace.perChildCost,
        details: tr(
          `Novo filho! Gasto mensal aumentou em ${formatCurrency(gameState.ratRace.perChildCost)}`,
          `New baby! Monthly expenses up by ${formatCurrency(gameState.ratRace.perChildCost)}`
        ),
        type: "expense",
      }
    );

    toast.info(tr("Parabéns pelo novo bebê!", "Congratulations on the new baby!"), {
      description: tr(
        `Seus gastos mensais aumentaram em ${formatCurrency(gameState.ratRace.perChildCost)}.`,
        `Your monthly expenses went up by ${formatCurrency(gameState.ratRace.perChildCost)}.`
      ),
    });
    return true;
  }, [
    gameState.ratRace.childrenCount,
    gameState.ratRace.perChildCost,
    commitState,
    tr,
  ]);

  const removeChild = useCallback(() => {
    if (gameState.ratRace.childrenCount <= 0) return;
    commitState(
      (prev) => ({
        ...prev,
        ratRace: {
          ...prev.ratRace,
          childrenCount: Math.max(0, prev.ratRace.childrenCount - 1),
        },
      }),
      {
        action: tr("Ajuste no Número de Filhos (-1)", "Children Count Adjusted (-1)"),
        details: tr("Reduzido 1 filho da contagem.", "Removed 1 child from the count."),
        type: "system",
      }
    );
  }, [gameState.ratRace.childrenCount, commitState, tr]);

  // Marcação de rodada: cada jogador marca a própria vez no seu aparelho
  const endTurn = useCallback(() => {
    commitState((prev) => {
      const turn = getTurn(prev);
      return { ...prev, turn: moveToRound(turn, turn.round + 1) };
    });
  }, [commitState]);

  const correctRound = useCallback(
    (round: number) => {
      if (!Number.isInteger(round) || round < 1) return;
      commitState((prev) => ({
        ...prev,
        turn: moveToRound(getTurn(prev), round),
      }));
    },
    [commitState]
  );

  // Evento de Tabuleiro: Demitido (Downsized) -> Paga Total de Gastos
  const payDownsized = useCallback(() => {
    const cost = ratRaceMetrics.totalExpenses;
    if (gameState.cashOnHand < cost) {
      toast.error(
        tr(
          "Caixa insuficiente para pagar a demissão!",
          "Not enough cash to cover Downsized!"
        ),
        {
          description: tr(
            `Você precisa pagar seus Gastos Totais de ${formatCurrency(cost)}, mas tem ${formatCurrency(gameState.cashOnHand)}. Pegue um empréstimo no banco.`,
            `You must pay your Total Expenses of ${formatCurrency(cost)} but have ${formatCurrency(gameState.cashOnHand)}. Take a bank loan.`
          ),
        }
      );
      return false;
    }

    commitState(
      (prev) => ({
        ...prev,
        cashOnHand: prev.cashOnHand - cost,
        turn: afterDownsized(getTurn(prev)),
      }),
      {
        action: tr("Demitido (Downsized)", "Downsized"),
        amount: -cost,
        details: tr(
          `Pagou o total de gastos mensais (${formatCurrency(cost)}) e perdeu 2 turnos.`,
          `Paid total monthly expenses (${formatCurrency(cost)}) and lost 2 turns.`
        ),
        type: "expense",
      }
    );

    toast.error(`${tr("Demitido!", "Downsized!")} -${formatCurrency(cost)}`, {
      description: tr(
        "Você pagou seus Gastos Totais e perde 2 turnos.",
        "You paid your Total Expenses and lose 2 turns."
      ),
    });
    return true;
  }, [ratRaceMetrics.totalExpenses, gameState.cashOnHand, commitState, tr]);

  // Evento de Tabuleiro: Caridade (10% do Ingresso Total)
  const payCharity = useCallback(() => {
    const cost = Math.round(ratRaceMetrics.totalIncome * 0.1);
    if (gameState.cashOnHand < cost) {
      toast.error(
        tr("Caixa insuficiente para Caridade", "Not enough cash for Charity"),
        {
          description: tr(
            `10% do seu ingresso total equivale a ${formatCurrency(cost)}.`,
            `10% of your total income is ${formatCurrency(cost)}.`
          ),
        }
      );
      return false;
    }

    commitState(
      (prev) => ({
        ...prev,
        cashOnHand: prev.cashOnHand - cost,
        turn: afterCharity(getTurn(prev)),
      }),
      {
        action: tr("Doação para Caridade (10%)", "Charity Donation (10%)"),
        amount: -cost,
        details: tr(
          `Doou ${formatCurrency(cost)} (10% do Ingresso Total). Jogue com 2 dados por 3 turnos!`,
          `Donated ${formatCurrency(cost)} (10% of Total Income). Roll 2 dice for 3 turns!`
        ),
        type: "expense",
      }
    );

    toast.success(
      `${tr("Caridade realizada!", "Charity done!")} -${formatCurrency(cost)}`,
      {
        description: tr(
          "Você pode usar 1 ou 2 dados pelos próximos 3 turnos!",
          "You may roll 1 or 2 dice for your next 3 turns!"
        ),
      }
    );
    return true;
  }, [ratRaceMetrics.totalIncome, gameState.cashOnHand, commitState, tr]);

  // ==================== ATIVOS: AÇÕES / FUNDOS / CDs ====================
  const buyStock = useCallback(
    (data: Omit<StockAsset, "id"> & { deductFromCash?: boolean }) => {
      const totalCost = Math.round(data.shares * data.costPerShare);
      const shouldDeduct = data.deductFromCash !== false;

      if (shouldDeduct && gameState.cashOnHand < totalCost) {
        toast.error(
          tr("Caixa insuficiente para comprar ações!", "Not enough cash to buy shares!"),
          {
            description: `${tr("Custo total", "Total cost")}: ${formatCurrency(totalCost)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const newStock: StockAsset = {
        id: `stk_${Date.now()}`,
        symbol: data.symbol.toUpperCase().trim(),
        description: data.description || data.symbol.toUpperCase().trim(),
        shares: Number(data.shares),
        costPerShare: Number(data.costPerShare),
        dividendPerShare: Number(data.dividendPerShare) || 0,
      };

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: shouldDeduct
            ? prev.cashOnHand - totalCost
            : prev.cashOnHand,
          ratRace: {
            ...prev.ratRace,
            stocks: [...prev.ratRace.stocks, newStock],
          },
        }),
        {
          action: `${tr("Compra de Ações", "Shares Bought")}: ${newStock.symbol}`,
          amount: shouldDeduct ? -totalCost : 0,
          details: tr(
            `${newStock.shares} ações de ${newStock.symbol} a ${formatCurrency(newStock.costPerShare)}/ação (Total: ${formatCurrency(totalCost)})`,
            `${newStock.shares} shares of ${newStock.symbol} at ${formatCurrency(newStock.costPerShare)}/share (Total: ${formatCurrency(totalCost)})`
          ),
          type: "asset",
        }
      );

      toast.success(
        `${tr("Comprou", "Bought")} ${newStock.shares}x ${newStock.symbol}`,
        {
          description: `${tr("Investimento total de", "Total investment of")} ${formatCurrency(totalCost)}`,
        }
      );
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  const sellStock = useCallback(
    (stockId: string, sellPricePerShare: number, sharesToSell?: number) => {
      const target = gameState.ratRace.stocks.find((s) => s.id === stockId);
      if (!target) return false;

      const qtyToSell =
        sharesToSell && sharesToSell > 0
          ? Math.min(target.shares, sharesToSell)
          : target.shares;

      const totalSaleValue = Math.round(qtyToSell * sellPricePerShare);
      const costBasis = Math.round(qtyToSell * target.costPerShare);
      const profit = totalSaleValue - costBasis;

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + totalSaleValue,
          ratRace: {
            ...prev.ratRace,
            stocks:
              qtyToSell >= target.shares
                ? prev.ratRace.stocks.filter((s) => s.id !== stockId)
                : prev.ratRace.stocks.map((s) =>
                    s.id === stockId
                      ? { ...s, shares: s.shares - qtyToSell }
                      : s
                  ),
          },
        }),
        {
          action: `${tr("Venda de Ações", "Shares Sold")}: ${target.symbol}`,
          amount: totalSaleValue,
          details: tr(
            `Vendeu ${qtyToSell}x ${target.symbol} a ${formatCurrency(sellPricePerShare)} (Recebeu: ${formatCurrency(totalSaleValue)} | Lucro: ${formatCurrency(profit)})`,
            `Sold ${qtyToSell}x ${target.symbol} at ${formatCurrency(sellPricePerShare)} (Received: ${formatCurrency(totalSaleValue)} | Profit: ${formatCurrency(profit)})`
          ),
          type: "asset",
        }
      );

      toast.success(
        `${tr("Venda de", "Sold")} ${target.symbol}: +${formatCurrency(totalSaleValue)}`,
        {
          description: `${tr("Lucro/Resultado da operação", "Profit/Result")}: ${formatCurrency(profit)}`,
        }
      );
      return true;
    },
    [gameState.ratRace.stocks, commitState, tr]
  );

  // Desdobramento (Split 2 por 1) ou Grupamento (Reverse Split 1 por 2) de Ações
  const splitStock = useCallback(
    (stockId: string, type: "2-for-1" | "1-for-2") => {
      const target = gameState.ratRace.stocks.find((s) => s.id === stockId);
      if (!target) return;

      const newShares =
        type === "2-for-1"
          ? target.shares * 2
          : Math.floor(target.shares / 2);

      if (newShares < 1) {
        toast.info(
          tr(
            "São necessárias ao menos 2 ações para o grupamento.",
            "A reverse split needs at least 2 shares."
          )
        );
        return;
      }

      // O split muda a quantidade, nunca o total investido nem o dividendo total
      const ratio = target.shares / newShares;

      commitState(
        (prev) => ({
          ...prev,
          ratRace: {
            ...prev.ratRace,
            stocks: prev.ratRace.stocks.map((s) =>
              s.id === stockId
                ? {
                    ...s,
                    shares: newShares,
                    costPerShare: target.costPerShare * ratio,
                    dividendPerShare: (target.dividendPerShare || 0) * ratio,
                  }
                : s
            ),
          },
        }),
        {
          action: `${tr("Split de Ações", "Stock Split")} (${type}): ${target.symbol}`,
          details: tr(
            `Quantidade de ${target.symbol} alterada de ${target.shares} para ${newShares} ações (custo por ação: ${formatCurrency(target.costPerShare * ratio)})`,
            `${target.symbol} went from ${target.shares} to ${newShares} shares (cost per share: ${formatCurrency(target.costPerShare * ratio)})`
          ),
          type: "asset",
        }
      );

      toast.info(
        tr(
          `Split ${type} aplicado em ${target.symbol}!`,
          `${type} split applied to ${target.symbol}!`
        )
      );
    },
    [gameState.ratRace.stocks, commitState, tr]
  );

  // ==================== ATIVOS: BENS MATERIAIS (IMÓVEIS) ====================
  const buyRealEstate = useCallback(
    (data: Omit<RealEstateAsset, "id"> & { deductFromCash?: boolean }) => {
      const downPayment = Math.round(data.downPayment);
      const shouldDeduct = data.deductFromCash !== false;

      if (shouldDeduct && gameState.cashOnHand < downPayment) {
        toast.error(
          tr(
            "Caixa insuficiente para a entrada do imóvel!",
            "Not enough cash for the property down payment!"
          ),
          {
            description: `${tr("Entrada", "Down payment")}: ${formatCurrency(downPayment)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const newAsset: RealEstateAsset = {
        id: `re_${Date.now()}`,
        description: data.description.trim(),
        downPayment,
        cost: Math.round(data.cost),
        mortgage: Math.round(data.mortgage),
        cashFlow: Math.round(data.cashFlow),
      };

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: shouldDeduct
            ? prev.cashOnHand - downPayment
            : prev.cashOnHand,
          ratRace: {
            ...prev.ratRace,
            realEstates: [...prev.ratRace.realEstates, newAsset],
          },
        }),
        {
          action: `${tr("Compra de Imóvel", "Property Bought")}: ${newAsset.description}`,
          amount: shouldDeduct ? -downPayment : 0,
          details: tr(
            `Entrada: ${formatCurrency(newAsset.downPayment)} | Custo: ${formatCurrency(newAsset.cost)} | Fluxo: ${formatSigned(newAsset.cashFlow)}/mês`,
            `Down payment: ${formatCurrency(newAsset.downPayment)} | Cost: ${formatCurrency(newAsset.cost)} | Cash flow: ${formatSigned(newAsset.cashFlow)}/mo`
          ),
          type: "asset",
        }
      );

      toast.success(
        `${tr("Imóvel adquirido", "Property acquired")}: ${newAsset.description}`,
        {
          description: `${tr("Fluxo de caixa passivo", "Passive cash flow")}: ${formatSigned(newAsset.cashFlow)}${tr("/mês", "/mo")}`,
        }
      );
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  const sellRealEstate = useCallback(
    (assetId: string, salePrice: number) => {
      const target = gameState.ratRace.realEstates.find(
        (r) => r.id === assetId
      );
      if (!target) return false;

      const netProceeds = Math.round(salePrice - target.mortgage);
      if (gameState.cashOnHand + netProceeds < 0) {
        toast.error(
          tr(
            "Caixa insuficiente para quitar a hipoteca",
            "Not enough cash to settle the mortgage"
          ),
          {
            description: tr(
              `A venda não cobre a hipoteca. Faltam ${formatCurrency(-(gameState.cashOnHand + netProceeds))}.`,
              `The sale does not cover the mortgage. You are ${formatCurrency(-(gameState.cashOnHand + netProceeds))} short.`
            ),
          }
        );
        return false;
      }

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + netProceeds,
          ratRace: {
            ...prev.ratRace,
            realEstates: prev.ratRace.realEstates.filter(
              (r) => r.id !== assetId
            ),
          },
        }),
        {
          action: `${tr("Venda de Imóvel", "Property Sold")}: ${target.description}`,
          amount: netProceeds,
          details: tr(
            `Vendido por ${formatCurrency(salePrice)} - Hipoteca ${formatCurrency(target.mortgage)} = Recebeu líquido ${formatCurrency(netProceeds)}`,
            `Sold for ${formatCurrency(salePrice)} - Mortgage ${formatCurrency(target.mortgage)} = Net received ${formatCurrency(netProceeds)}`
          ),
          type: "asset",
        }
      );

      toast.success(`${tr("Imóvel vendido", "Property sold")}: ${target.description}`, {
        description: `${tr("Valor líquido recebido no caixa", "Net cash received")}: ${formatCurrency(netProceeds)}`,
      });
      return true;
    },
    [gameState.ratRace.realEstates, gameState.cashOnHand, commitState, tr]
  );

  // ==================== ATIVOS: NEGÓCIOS ====================
  const buyBusiness = useCallback(
    (data: Omit<BusinessAsset, "id"> & { deductFromCash?: boolean }) => {
      const downPayment = Math.round(data.downPayment);
      const shouldDeduct = data.deductFromCash !== false;

      if (shouldDeduct && gameState.cashOnHand < downPayment) {
        toast.error(
          tr(
            "Caixa insuficiente para a entrada do negócio!",
            "Not enough cash for the business down payment!"
          ),
          {
            description: `${tr("Entrada", "Down payment")}: ${formatCurrency(downPayment)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const newBiz: BusinessAsset = {
        id: `biz_${Date.now()}`,
        description: data.description.trim(),
        downPayment,
        cost: Math.round(data.cost),
        liability: Math.round(data.liability),
        cashFlow: Math.round(data.cashFlow),
      };

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: shouldDeduct
            ? prev.cashOnHand - downPayment
            : prev.cashOnHand,
          ratRace: {
            ...prev.ratRace,
            businesses: [...prev.ratRace.businesses, newBiz],
          },
        }),
        {
          action: `${tr("Compra de Negócio", "Business Bought")}: ${newBiz.description}`,
          amount: shouldDeduct ? -downPayment : 0,
          details: tr(
            `Entrada: ${formatCurrency(newBiz.downPayment)} | Fluxo Mensal: ${formatCurrency(newBiz.cashFlow)}`,
            `Down payment: ${formatCurrency(newBiz.downPayment)} | Monthly Cash Flow: ${formatCurrency(newBiz.cashFlow)}`
          ),
          type: "asset",
        }
      );

      toast.success(
        `${tr("Negócio adquirido", "Business acquired")}: ${newBiz.description}`,
        {
          description: `${tr("Fluxo de caixa passivo", "Passive cash flow")}: ${formatSigned(newBiz.cashFlow)}${tr("/mês", "/mo")}`,
        }
      );
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  const sellBusiness = useCallback(
    (businessId: string, salePrice: number) => {
      const target = gameState.ratRace.businesses.find(
        (b) => b.id === businessId
      );
      if (!target) return false;

      const netProceeds = Math.round(salePrice - target.liability);
      if (gameState.cashOnHand + netProceeds < 0) {
        toast.error(
          tr(
            "Caixa insuficiente para quitar o passivo",
            "Not enough cash to settle the liability"
          ),
          {
            description: tr(
              `A venda não cobre o passivo. Faltam ${formatCurrency(-(gameState.cashOnHand + netProceeds))}.`,
              `The sale does not cover the liability. You are ${formatCurrency(-(gameState.cashOnHand + netProceeds))} short.`
            ),
          }
        );
        return false;
      }

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand + netProceeds,
          ratRace: {
            ...prev.ratRace,
            businesses: prev.ratRace.businesses.filter(
              (b) => b.id !== businessId
            ),
          },
        }),
        {
          action: `${tr("Venda de Negócio", "Business Sold")}: ${target.description}`,
          amount: netProceeds,
          details: tr(
            `Vendido por ${formatCurrency(salePrice)} - Passivo ${formatCurrency(target.liability)} = Líquido ${formatCurrency(netProceeds)}`,
            `Sold for ${formatCurrency(salePrice)} - Liability ${formatCurrency(target.liability)} = Net ${formatCurrency(netProceeds)}`
          ),
          type: "asset",
        }
      );

      toast.success(`${tr("Negócio vendido", "Business sold")}: ${target.description}`, {
        description: `${tr("Recebeu líquido no caixa", "Net cash received")}: ${formatCurrency(netProceeds)}`,
      });
      return true;
    },
    [gameState.ratRace.businesses, gameState.cashOnHand, commitState, tr]
  );

  // ==================== ATIVOS: JUROS / CDs ====================
  const addInterestItem = useCallback(
    (data: Omit<InterestItem, "id"> & { deductFromCash?: boolean }) => {
      const principal = Math.round(data.principal);
      const shouldDeduct = data.deductFromCash !== false;

      if (shouldDeduct && gameState.cashOnHand < principal) {
        toast.error(
          tr(
            "Caixa insuficiente para este título de juros!",
            "Not enough cash for this interest security!"
          ),
          {
            description: `${tr("Custo", "Cost")}: ${formatCurrency(principal)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const item: InterestItem = {
        id: `int_${Date.now()}`,
        description: data.description.trim(),
        principal,
        cashFlow: Math.round(data.cashFlow),
      };

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: shouldDeduct
            ? prev.cashOnHand - principal
            : prev.cashOnHand,
          ratRace: {
            ...prev.ratRace,
            interests: [...prev.ratRace.interests, item],
          },
        }),
        {
          action: `${tr("Aplicação de Juros", "Interest Investment")}: ${item.description}`,
          amount: shouldDeduct ? -principal : 0,
          details: `${tr("Principal", "Principal")}: ${formatCurrency(item.principal)} | ${tr("Juros mensais", "Monthly interest")}: +${formatCurrency(item.cashFlow)}`,
          type: "asset",
        }
      );

      toast.success(`${tr("Adicionado", "Added")}: ${item.description}`);
      return true;
    },
    [gameState.cashOnHand, commitState, tr]
  );

  const removeInterestItem = useCallback(
    (id: string, redeemToCash = true) => {
      const target = gameState.ratRace.interests.find((i) => i.id === id);
      if (!target) return;

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: redeemToCash
            ? prev.cashOnHand + target.principal
            : prev.cashOnHand,
          ratRace: {
            ...prev.ratRace,
            interests: prev.ratRace.interests.filter((i) => i.id !== id),
          },
        }),
        {
          action: `${tr("Resgate de Juros", "Interest Redeemed")}: ${target.description}`,
          amount: redeemToCash ? target.principal : 0,
          details: redeemToCash
            ? tr(
                `Resgatou ${formatCurrency(target.principal)} para o caixa`,
                `Redeemed ${formatCurrency(target.principal)} to cash`
              )
            : `${tr("Removido", "Removed")} ${target.description}`,
          type: "asset",
        }
      );
      toast.info(
        tr(`${target.description} removido.`, `${target.description} removed.`)
      );
    },
    [gameState.ratRace.interests, commitState, tr]
  );

  // Edição Manual de Campos da Corrida dos Ratos (House Rules)
  const updateManualRatRaceFields = useCallback(
    (updates: {
      salary?: number;
      savings?: number;
      perChildCost?: number;
      expenses?: Partial<CashflowGameState["ratRace"]["expenses"]>;
      liabilities?: Partial<CashflowGameState["ratRace"]["liabilities"]>;
    }) => {
      commitState(
        (prev) => ({
          ...prev,
          ratRace: {
            ...prev.ratRace,
            salary: updates.salary ?? prev.ratRace.salary,
            savings: updates.savings ?? prev.ratRace.savings,
            perChildCost: updates.perChildCost ?? prev.ratRace.perChildCost,
            expenses: {
              ...prev.ratRace.expenses,
              ...(updates.expenses || {}),
            },
            liabilities: {
              ...prev.ratRace.liabilities,
              ...(updates.liabilities || {}),
            },
          },
        }),
        {
          action: tr("Edição Manual da Ficha", "Manual Sheet Edit"),
          details: tr(
            "Valores base do balanço ajustados manualmente pelo jogador.",
            "Base values of the sheet edited by the player."
          ),
          type: "system",
        }
      );
      toast.success(tr("Ficha atualizada com sucesso!", "Sheet updated!"));
    },
    [commitState, tr]
  );

  // ==================== TRANSIÇÃO E PISTA RÁPIDA ====================
  const setPhase = useCallback(
    (phase: "RAT_RACE" | "FAST_TRACK") => {
      // Trocar de tela não é uma jogada: fica fora do histórico de desfazer
      commitState(
        (prev) => ({
          ...prev,
          phase,
        }),
        undefined,
        false
      );
    },
    [commitState]
  );

  const enterFastTrack = useCallback(() => {
    // O pagamento de 100x acontece uma única vez por partida
    if (gameState.fastTrack.initialCashflowDayIncome > 0) {
      setPhase("FAST_TRACK");
      return;
    }
    if (!ratRaceMetrics.canExitRatRace) return;

    const {
      roundedPassiveIncome,
      initialCashflowDayIncome,
      targetIncomeToWin,
    } = calculateFastTrackTransition(ratRaceMetrics.passiveIncome);

    commitState(
      (prev) => ({
        ...prev,
        phase: "FAST_TRACK",
        // Os dados extras da Caridade são da Corrida dos Ratos
        turn: { ...getTurn(prev), charityUntil: 0 },
        cashOnHand: prev.cashOnHand + initialCashflowDayIncome,
        fastTrack: {
          ...prev.fastTrack,
          passiveIncomeFromRatRace: roundedPassiveIncome,
          initialCashflowDayIncome,
          targetIncomeToWin,
        },
      }),
      {
        action: tr("SAIU DA CORRIDA DOS RATOS!", "OUT OF THE RAT RACE!"),
        amount: initialCashflowDayIncome,
        details: tr(
          `Ingresso Passivo (${formatCurrency(roundedPassiveIncome)}) x 100 = Novo Ingresso de Dia de Cashflow: ${formatCurrency(initialCashflowDayIncome)}`,
          `Passive Income (${formatCurrency(roundedPassiveIncome)}) x 100 = New Cash Flow Day Income: ${formatCurrency(initialCashflowDayIncome)}`
        ),
        type: "milestone",
      }
    );

    toast.success(
      tr(
        "PARABÉNS! Você saiu da Corrida dos Ratos!",
        "CONGRATULATIONS! You are out of the Rat Race!"
      ),
      {
        description: tr(
          `Seus ativos foram multiplicados por 100x! Você recebeu ${formatCurrency(initialCashflowDayIncome)}!`,
          `Your assets were multiplied 100x! You received ${formatCurrency(initialCashflowDayIncome)}!`
        ),
      }
    );
  }, [
    gameState.fastTrack.initialCashflowDayIncome,
    ratRaceMetrics.canExitRatRace,
    ratRaceMetrics.passiveIncome,
    setPhase,
    commitState,
    tr,
  ]);

  const buyFastTrackBusiness = useCallback(
    (data: Omit<FastTrackBusiness, "id"> & { deductFromCash?: boolean }) => {
      if (gameState.fastTrack.initialCashflowDayIncome <= 0) return false;
      const cost = Math.round(data.cost);
      const shouldDeduct = data.deductFromCash !== false;

      if (shouldDeduct && gameState.cashOnHand < cost) {
        toast.error(
          tr(
            "Caixa insuficiente para comprar este negócio na Pista Rápida!",
            "Not enough cash to buy this Fast Track business!"
          ),
          {
            description: `${tr("Custo", "Cost")}: ${formatCurrency(cost)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const newBiz: FastTrackBusiness = {
        id: `ft_biz_${Date.now()}`,
        description: data.description.trim(),
        cost,
        monthlyCashflow: Math.round(data.monthlyCashflow),
      };

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: shouldDeduct ? prev.cashOnHand - cost : prev.cashOnHand,
          fastTrack: {
            ...prev.fastTrack,
            businesses: [...prev.fastTrack.businesses, newBiz],
          },
        }),
        {
          action: `${tr("Negócio Pista Rápida", "Fast Track Business")}: ${newBiz.description}`,
          amount: shouldDeduct ? -cost : 0,
          details: `${tr("Custo", "Cost")}: ${formatCurrency(newBiz.cost)} | ${tr("Novo Fluxo Mensal", "New Monthly Cash Flow")}: +${formatCurrency(newBiz.monthlyCashflow)}`,
          type: "asset",
        }
      );

      toast.success(
        tr("Negócio adquirido na Pista Rápida!", "Fast Track business acquired!"),
        {
          description: `${newBiz.description} (+${formatCurrency(newBiz.monthlyCashflow)}${tr("/mês", "/mo")})`,
        }
      );
      return true;
    },
    [
      gameState.cashOnHand,
      gameState.fastTrack.initialCashflowDayIncome,
      commitState,
      tr,
    ]
  );

  const removeFastTrackBusiness = useCallback(
    (id: string) => {
      commitState(
        (prev) => ({
          ...prev,
          fastTrack: {
            ...prev.fastTrack,
            businesses: prev.fastTrack.businesses.filter((b) => b.id !== id),
          },
        }),
        {
          action: tr("Negócio Removido (Pista Rápida)", "Business Removed (Fast Track)"),
          details: tr(
            "Registro removido da tabela da Pista Rápida.",
            "Entry removed from the Fast Track table."
          ),
          type: "system",
        }
      );
    },
    [commitState, tr]
  );

  const purchaseDream = useCallback(
    (customCost?: number) => {
      if (gameState.fastTrack.initialCashflowDayIncome <= 0) return false;
      const cost =
        typeof customCost === "number"
          ? Math.round(customCost)
          : gameState.selectedDreamCost;

      if (gameState.cashOnHand < cost) {
        toast.error(
          tr(
            "Caixa insuficiente para comprar seu Sonho!",
            "Not enough cash to buy your Dream!"
          ),
          {
            description: `${tr("Custo do Sonho", "Dream cost")}: ${formatCurrency(cost)} | ${tr("Seu caixa", "Your cash")}: ${formatCurrency(gameState.cashOnHand)}`,
          }
        );
        return false;
      }

      const dreamName = getDreamName(
        gameState.selectedDreamId,
        gameState.selectedDreamName,
        language
      );

      commitState(
        (prev) => ({
          ...prev,
          cashOnHand: prev.cashOnHand - cost,
          fastTrack: {
            ...prev.fastTrack,
            dreamPurchased: true,
          },
        }),
        {
          action: `${tr("COMPROU O SONHO", "DREAM PURCHASED")}: ${dreamName}!`,
          amount: -cost,
          details: tr(
            `Conquistou o sonho "${dreamName}" por ${formatCurrency(cost)} e VENCEU O JOGO!`,
            `Achieved the dream "${dreamName}" for ${formatCurrency(cost)} and WON THE GAME!`
          ),
          type: "milestone",
        }
      );

      toast.success(
        tr(
          `VITÓRIA! Você comprou seu sonho: ${dreamName}!`,
          `VICTORY! You bought your dream: ${dreamName}!`
        )
      );
      return true;
    },
    [
      gameState.selectedDreamCost,
      gameState.selectedDreamName,
      gameState.selectedDreamId,
      gameState.cashOnHand,
      gameState.fastTrack.initialCashflowDayIncome,
      commitState,
      language,
      tr,
    ]
  );

  // ==================== SLOTS, EXPORTAÇÃO, IMPORTAÇÃO & RESET ====================
  const resetGame = useCallback(
    (professionId?: string) => {
      const prof = getProfessionById(professionId || gameState.professionId);
      const fresh = createInitialGameState(
        prof,
        gameState.playerName,
        gameState.auditorName,
        new Date().toISOString(),
        language
      );
      fresh.id = `game_${Date.now()}`;
      setUndoStack((stack) => [gameState, ...stack.slice(0, MAX_UNDO_STEPS - 1)]);
      setGameState(fresh);
      toast.info(tr("Partida reiniciada!", "Game restarted!"), {
        description: tr(
          `Nova ficha criada como ${prof.name}.`,
          `New sheet created as ${getProfessionName(prof.id, "en")}.`
        ),
      });
    },
    [gameState, setGameState, language, tr]
  );

  const saveCurrentToSlots = useCallback(
    (customSlotName?: string) => {
      const slotToSave: CashflowGameState = {
        ...gameState,
        slotName:
          customSlotName?.trim() ||
          `${gameState.playerName} (${getProfessionName(gameState.professionId, language)})`,
        updatedAt: new Date().toISOString(),
      };

      // Só sobrescreve o salvamento da mesma partida com o mesmo nome
      setSavedSlots((prev) => {
        const baseId = slotToSave.id.split("~")[0];
        const same = prev.find(
          (s) =>
            s.id.split("~")[0] === baseId && s.slotName === slotToSave.slotName
        );
        if (same) {
          return prev.map((s) =>
            s === same ? { ...slotToSave, id: same.id } : s
          );
        }
        const id = prev.some((s) => s.id === baseId)
          ? `${baseId}~${Date.now()}`
          : baseId;
        return [{ ...slotToSave, id }, ...prev];
      });

      toast.success(tr("Partida salva nos slots locais!", "Game saved on this device!"), {
        description: slotToSave.slotName,
      });
    },
    [gameState, setSavedSlots, language, tr]
  );

  const loadSlot = useCallback(
    (slotId: string) => {
      const found = savedSlots.find((s) => s.id === slotId);
      if (!found) return;
      setUndoStack((stack) => [gameState, ...stack.slice(0, MAX_UNDO_STEPS - 1)]);
      setGameState(found);
      toast.success(`${tr("Partida carregada", "Game loaded")}: ${found.slotName}`);
    },
    [savedSlots, gameState, setGameState, tr]
  );

  const deleteSlot = useCallback(
    (slotId: string) => {
      setSavedSlots((prev) => prev.filter((s) => s.id !== slotId));
      toast.info(tr("Partida removida dos salvos.", "Saved game removed."));
    },
    [setSavedSlots, tr]
  );

  const exportGameJson = useCallback(() => {
    const dataStr = JSON.stringify(gameState, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = gameState.playerName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "_");
    link.href = url;
    link.download = `cashflow_${safeName}_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(tr("Arquivo JSON exportado com sucesso!", "JSON file exported!"));
  }, [gameState, tr]);

  const importGameJson = useCallback(
    (jsonString: string) => {
      try {
        const parsed: unknown = JSON.parse(jsonString);
        if (!isValidGameState(parsed)) {
          throw new Error("Formato inválido");
        }
        setUndoStack((stack) => [gameState, ...stack.slice(0, MAX_UNDO_STEPS - 1)]);
        setGameState(parsed);
        toast.success(tr("Partida importada com sucesso!", "Game imported!"), {
          description: `${parsed.playerName} - ${getProfessionName(parsed.professionId, language)}`,
        });
        return true;
      } catch {
        toast.error(tr("Erro ao importar arquivo JSON", "Could not import the JSON file"), {
          description: tr(
            "Certifique-se de que o arquivo foi exportado pelo App Cashflow.",
            "Make sure the file was exported by the Cashflow app."
          ),
        });
        return false;
      }
    },
    [gameState, setGameState, language, tr]
  );

  return {
    gameState,
    isHydrated,
    ratRaceMetrics,
    fastTrackMetrics,
    canUndo: undoStack.length > 0,
    savedSlots,
    actions: {
      undo,
      updateProfile,
      selectProfession,
      selectDream,
      receivePayday,
      adjustCash,
      takeBankLoan,
      payOffDebt,
      buyOnInstallments,
      payOffInstallment,
      addChild,
      removeChild,
      endTurn,
      correctRound,
      payDownsized,
      payCharity,
      buyStock,
      sellStock,
      splitStock,
      buyRealEstate,
      sellRealEstate,
      buyBusiness,
      sellBusiness,
      addInterestItem,
      removeInterestItem,
      updateManualRatRaceFields,
      enterFastTrack,
      setPhase,
      buyFastTrackBusiness,
      removeFastTrackBusiness,
      purchaseDream,
      resetGame,
      saveCurrentToSlots,
      loadSlot,
      deleteSlot,
      exportGameJson,
      importGameJson,
    },
  };
}
