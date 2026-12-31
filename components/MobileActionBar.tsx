"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/cashflow-engine";
import { singleClick } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { Coins, LayoutGrid, Undo2 } from "lucide-react";

interface MobileActionBarProps {
  cashOnHand: number;
  paydayAmount: number;
  paydayDisabled?: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onReceivePayday: () => void;
  onOpenActions?: () => void;
  /** Marcação de rodada, acima dos botões */
  children?: React.ReactNode;
}

/**
 * Barra fixa na zona do polegar: caixa sempre visível (Heurística 1),
 * desfazer sempre à mão (Heurística 3) e atalhos (Heurística 7).
 */
export function MobileActionBar({
  cashOnHand,
  paydayAmount,
  paydayDisabled,
  canUndo,
  onUndo,
  onReceivePayday,
  onOpenActions,
  children,
}: MobileActionBarProps) {
  const { t } = useLanguage();
  const iconClass = "h-12 w-12 shrink-0 flex-col gap-0.5 rounded-xl px-0 text-[10px]";

  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-3 pt-2.5 pb-safe shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur sm:hidden">
      {children}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold text-muted-foreground">
            {t.cashShort}
          </div>
          <div
            aria-live="polite"
            className="truncate text-lg font-extrabold leading-tight text-emerald-600 dark:text-emerald-400"
          >
            {formatCurrency(cashOnHand)}
          </div>
        </div>

        <Button
          variant="outline"
          className={iconClass}
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 className="h-4 w-4" />
          {t.undo}
        </Button>

        {onOpenActions && (
          <Button variant="outline" className={iconClass} onClick={onOpenActions}>
            <LayoutGrid className="h-4 w-4" />
            {t.actionsShort}
          </Button>
        )}

        <Button
          variant="gold"
          disabled={paydayDisabled}
          onClick={singleClick(onReceivePayday)}
          className="h-12 shrink-0 gap-2 rounded-xl px-3"
        >
          <Coins className="h-5 w-5" />
          <span className="flex flex-col items-start leading-tight">
            <span className="text-[11px] font-semibold">Payday</span>
            <span className="text-sm font-extrabold">
              {paydayAmount >= 0 ? "+" : ""}
              {formatCurrency(paydayAmount)}
            </span>
          </span>
        </Button>
      </div>
    </nav>
  );
}
