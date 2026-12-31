import type { CashflowGameState, TurnState } from "@/types/cashflow";

export const SKIPPED_TURNS = 2; // Demitido
export const CHARITY_TURNS = 3; // Caridade

const FIRST_TURN: TurnState = { round: 1, skipUntil: 0, charityUntil: 0 };

export const getTurn = (state: Pick<CashflowGameState, "turn">): TurnState =>
  state.turn ?? FIRST_TURN;

function moveEffect(until: number, from: number, to: number, total: number) {
  // Um efeito já encerrado só volta se a nova rodada cair dentro dele
  if (until < from && to <= until - total) return 0;
  // Um efeito em aberto nunca passa do total de turnos da regra
  return Math.min(until, to + total);
}

/** Vai para outra rodada, avançando ou corrigindo para trás. */
export function moveToRound(turn: TurnState, round: number): TurnState {
  return {
    round,
    skipUntil: moveEffect(turn.skipUntil, turn.round, round, SKIPPED_TURNS),
    charityUntil: moveEffect(
      turn.charityUntil,
      turn.round,
      round,
      CHARITY_TURNS
    ),
  };
}

/** Os turnos perdidos começam na próxima vez, e o efeito da Caridade acaba. */
export const afterDownsized = (turn: TurnState): TurnState => ({
  ...turn,
  skipUntil: turn.round + SKIPPED_TURNS,
  charityUntil: 0,
});

/** O benefício vale a partir da próxima vez. */
export const afterCharity = (turn: TurnState): TurnState => ({
  ...turn,
  charityUntil: turn.round + CHARITY_TURNS,
});

/** Turnos restantes contando o atual; "next" = o efeito só começa na próxima vez. */
function remaining(round: number, until: number, total: number) {
  if (round > until) return { now: 0, next: false };
  const left = until - round + 1;
  return left > total ? { now: 0, next: true } : { now: left, next: false };
}

export function getTurnStatus(turn: TurnState) {
  return {
    round: turn.round,
    skip: remaining(turn.round, turn.skipUntil, SKIPPED_TURNS),
    charity: remaining(turn.round, turn.charityUntil, CHARITY_TURNS),
  };
}
