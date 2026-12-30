"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/cashflow-engine";
import { useLanguage } from "@/context/LanguageContext";
import { cn, singleClick } from "@/lib/utils";
import {
  ArrowLeftRight,
  Baby,
  CreditCard,
  HeartHandshake,
  Landmark,
  PlusCircle,
  Settings2,
  ShoppingBag,
  UserX,
} from "lucide-react";

interface QuickActionBarProps {
  childrenCount: number;
  perChildCost: number;
  totalExpenses: number;
  charityCost: number;
  onOpenAddAsset: (tab?: "stock" | "realEstate" | "business" | "interest") => void;
  onOpenSellAsset: () => void;
  onOpenLoan: () => void;
  onOpenPayDebt: () => void;
  onOpenCashAdjust: (tab?: "doodad" | "bonus" | "manual") => void;
  onAddChild: () => void;
  onPayDownsized: () => void;
  onPayCharity: () => void;
  /** Chamado após uma ação, para fechar o painel de ações no celular */
  onDone?: () => void;
}

const ActionTile = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    icon: React.ReactNode;
    label: React.ReactNode;
  }
>(({ icon, label, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      "flex min-h-[5rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border bg-background px-1.5 py-2 text-center text-xs font-semibold leading-tight transition-all hover:border-cashflow-purple/40 hover:shadow-sm active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
      className
    )}
    {...props}
  >
    {icon}
    <span className="max-w-full break-words">{label}</span>
  </button>
));
ActionTile.displayName = "ActionTile";

export function QuickActionBar({
  childrenCount,
  perChildCost,
  totalExpenses,
  charityCost,
  onOpenAddAsset,
  onOpenSellAsset,
  onOpenLoan,
  onOpenPayDebt,
  onOpenCashAdjust,
  onAddChild,
  onPayDownsized,
  onPayCharity,
  onDone,
}: QuickActionBarProps) {
  const { t } = useLanguage();
  const run = (action: () => void) => () => {
    onDone?.();
    action();
  };
  const iconClass = "h-5 w-5 shrink-0";

  return (
    <section aria-label={t.boardActions} className="space-y-2">
      <h2 className="text-sm font-bold text-muted-foreground">
        {t.boardActions}
      </h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        <ActionTile
          icon={<PlusCircle className={cn(iconClass, "text-emerald-500")} />}
          label={t.buyAssetBtn}
          onClick={run(() => onOpenAddAsset("realEstate"))}
        />
        <ActionTile
          icon={<ArrowLeftRight className={cn(iconClass, "text-cyan-500")} />}
          label={t.marketSellBtn}
          onClick={run(onOpenSellAsset)}
        />
        <ActionTile
          icon={<ShoppingBag className={cn(iconClass, "text-red-500")} />}
          label={t.doodadsBtn}
          onClick={run(() => onOpenCashAdjust("doodad"))}
        />
        <ActionTile
          icon={<Landmark className={cn(iconClass, "text-amber-500")} />}
          label={t.bankLoanBtn}
          onClick={run(onOpenLoan)}
        />
        <ActionTile
          icon={<CreditCard className={cn(iconClass, "text-emerald-500")} />}
          label={t.payDebtsBtn}
          onClick={run(onOpenPayDebt)}
        />
        <ActionTile
          icon={<Baby className={cn(iconClass, "text-cyan-500")} />}
          label={`${t.addChildBtn} (${childrenCount}/3)`}
          title={t.childTooltip.replace("{amount}", formatCurrency(perChildCost))}
          disabled={childrenCount >= 3}
          onClick={singleClick(run(onAddChild))}
        />

        {/* Caridade (10% do Ingresso Total) */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <ActionTile
              icon={<HeartHandshake className={cn(iconClass, "text-pink-500")} />}
              label={t.charityBtn}
            />
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.charityTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {t.charityDesc.replace("{amount}", formatCurrency(charityCost))}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
              <AlertDialogAction
                onClick={run(onPayCharity)}
                className="bg-emerald-600 hover:bg-emerald-500"
              >
                {t.charityConfirm.replace("{amount}", formatCurrency(charityCost))}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Demitido (Downsized) */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <ActionTile
              icon={<UserX className={cn(iconClass, "text-rose-600")} />}
              label={t.downsizedBtn}
            />
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.downsizedTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {t.downsizedDesc.replace("{amount}", formatCurrency(totalExpenses))}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
              <AlertDialogAction
                onClick={run(onPayDownsized)}
                className="bg-rose-600 hover:bg-rose-500"
              >
                {t.downsizedConfirm.replace("{amount}", formatCurrency(totalExpenses))}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <ActionTile
          icon={<Settings2 className={cn(iconClass, "text-slate-500")} />}
          label={t.adjustSheetBtn}
          onClick={run(() => onOpenCashAdjust("manual"))}
        />
      </div>
    </section>
  );
}
