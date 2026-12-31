"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MissingDataHint } from "@/components/MissingDataHint";
import { cn, singleClick } from "@/lib/utils";
import { isWholeQuantity } from "@/lib/validation";
import { getTurnStatus } from "@/lib/turns";
import { TurnState } from "@/types/cashflow";
import { useLanguage } from "@/context/LanguageContext";
import { Dices, Flag, Minus, Pencil, Plus, UserX } from "lucide-react";

interface TurnBarProps {
  turn: TurnState;
  onEndTurn: () => void;
  onCorrectRound: (round: number) => void;
  className?: string;
}

/** Rodada atual, turnos perdidos ou com dados extras e o botão de fim de vez. */
export function TurnBar({
  turn,
  onEndTurn,
  onCorrectRound,
  className,
}: TurnBarProps) {
  const { t } = useLanguage();
  const inputId = React.useId();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("1");

  const { round, skip, charity } = getTurnStatus(turn);
  const isSkipping = skip.now > 0;
  const invalidDraft = !isWholeQuantity(draft);

  const skipText = skip.next
    ? t.skipNext
    : skip.now > 1
    ? t.skipTwoLeft
    : skip.now === 1
    ? t.skipLast
    : null;
  const charityText = charity.next
    ? t.charityNext
    : charity.now > 1
    ? t.charityLeft.replace("{n}", String(charity.now))
    : charity.now === 1
    ? t.charityLast
    : null;

  const step = (delta: number) =>
    setDraft((value) => String(Math.max(1, (Number(value) || 1) + delta)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidDraft) return;
    if (Number(draft) !== round) onCorrectRound(Number(draft));
    setEditing(false);
  };

  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => {
            setDraft(String(round));
            setEditing(true);
          }}
          title={t.roundEditTitle}
          className="-ml-1 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-base font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-live="polite">
            {t.roundLabel} {round}
          </span>
          <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="sr-only">{t.roundEditTitle}</span>
        </button>
        {skipText && (
          <p className="flex items-start gap-1 text-xs font-semibold leading-tight text-rose-600 dark:text-rose-400">
            <UserX className="h-3.5 w-3.5 shrink-0" />
            {skipText}
          </p>
        )}
        {charityText && (
          <p className="flex items-start gap-1 text-xs font-semibold leading-tight text-emerald-700 dark:text-emerald-400">
            <Dices className="h-3.5 w-3.5 shrink-0" />
            {charityText}
          </p>
        )}
      </div>

      <Button
        type="button"
        variant={isSkipping ? "outline" : "cashflow"}
        onClick={singleClick(onEndTurn)}
        className="h-11 shrink-0 gap-1.5 rounded-xl px-3 text-sm sm:h-11"
      >
        <Flag className="h-4 w-4" />
        {isSkipping ? t.skipTurnBtn : t.endTurnBtn}
      </Button>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t.roundEditTitle}</DialogTitle>
            <DialogDescription>{t.roundEditDesc}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={inputId}>{t.roundLabel}</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t.roundDecrease}
                  disabled={Number(draft) <= 1}
                  onClick={() => step(-1)}
                  className="h-11 w-11 shrink-0 px-0"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  id={inputId}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-invalid={invalidDraft}
                  className="text-center font-bold sm:h-11"
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t.roundIncrease}
                  onClick={() => step(1)}
                  className="h-11 w-11 shrink-0 px-0"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <MissingDataHint show={invalidDraft} message={t.invalidRound} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                {t.cancel}
              </Button>
              <Button type="submit" variant="cashflow" disabled={invalidDraft}>
                {t.confirm}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
