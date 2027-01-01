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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CashflowGameState } from "@/types/cashflow";
import { formatCurrency } from "@/lib/cashflow-engine";
import {
  hasText,
  isNotNegative,
  isPositive,
  isWholeQuantity,
  withoutThousandsDots,
} from "@/lib/validation";
import { MissingDataHint } from "@/components/MissingDataHint";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import { Edit3, ShoppingBag, Wallet } from "lucide-react";

interface CashAdjustmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "doodad" | "bonus" | "manual";
  gameState: CashflowGameState;
  onAdjustCash: (
    amount: number,
    mode: "add" | "subtract" | "set",
    reason: string
  ) => boolean | undefined;
  onBuyOnInstallments: (data: {
    description: string;
    downPayment: number;
    liability: number;
    monthlyPayment: number;
  }) => boolean;
  onUpdateManualFields: (updates: {
    salary?: number;
    savings?: number;
    perChildCost?: number;
    expenses?: Partial<CashflowGameState["ratRace"]["expenses"]>;
    liabilities?: Partial<CashflowGameState["ratRace"]["liabilities"]>;
  }) => void;
}

const DOODAD_PRESETS = [
  { label: "TV de Tela Grande", labelEn: "Big Screen TV", amount: 500 },
  { label: "Jantar com Amigos", labelEn: "Dinner with Friends", amount: 100 },
  { label: "Tacos de Golfe Novos", labelEn: "New Golf Clubs", amount: 300 },
  { label: "Relógio de Luxo", labelEn: "Luxury Watch", amount: 400 },
  { label: "Conserto do Carro", labelEn: "Car Repair", amount: 600 },
  { label: "Férias em Família", labelEn: "Family Vacation", amount: 1500 },
];

const INSTALLMENT_PRESETS = [
  {
    label: "Lancha Nova",
    labelEn: "New Boat",
    downPayment: 1000,
    liability: 17000,
    monthlyPayment: 340,
  },
];

const EMPTY_INSTALLMENT = {
  description: "",
  downPayment: "",
  liability: "",
  monthlyPayment: "",
};

export function CashAdjustmentModal({
  open,
  onOpenChange,
  defaultTab = "doodad",
  gameState,
  onAdjustCash,
  onBuyOnInstallments,
  onUpdateManualFields,
}: CashAdjustmentModalProps) {
  const { language, t } = useLanguage();
  const tr = (pt: string, en: string) => (language === "en" ? en : pt);
  const [tab, setTab] = React.useState<string>(defaultTab);

  // Doodad / Bonus state
  const [amount, setAmount] = React.useState("200");
  const [reason, setReason] = React.useState(
    language === "en" ? "Doodad Expense" : "Doidice / Capricho"
  );

  // Doidice a prazo: entrada + saldo em obrigações + parcela mensal
  const [onInstallments, setOnInstallments] = React.useState(false);
  const [installment, setInstallment] = React.useState(EMPTY_INSTALLMENT);

  const [bonusReason, setBonusReason] = React.useState(
    language === "en" ? "Extra Cash Inflow" : "Entrada Extra no Caixa"
  );

  // Manual sheet fields
  const [salary, setSalary] = React.useState(String(gameState.ratRace.salary));
  const [perChildCost, setPerChildCost] = React.useState(
    String(gameState.ratRace.perChildCost)
  );
  const [taxes, setTaxes] = React.useState(
    String(gameState.ratRace.expenses.taxes)
  );
  const [otherExpenses, setOtherExpenses] = React.useState(
    String(gameState.ratRace.expenses.otherExpenses)
  );

  // Ao abrir (ou mudar a ficha), recarrega o formulário durante a renderização
  const openKey = open
    ? `${defaultTab}|${language}|${gameState.id}|${gameState.updatedAt}`
    : null;
  const [lastOpenKey, setLastOpenKey] = React.useState(openKey);
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (open) {
      setTab(defaultTab);
      setSalary(String(gameState.ratRace.salary));
      setPerChildCost(String(gameState.ratRace.perChildCost));
      setTaxes(String(gameState.ratRace.expenses.taxes));
      setOtherExpenses(String(gameState.ratRace.expenses.otherExpenses));
      setReason(language === "en" ? "Doodad Expense" : "Doidice / Capricho");
      setOnInstallments(false);
      setInstallment(EMPTY_INSTALLMENT);
      setBonusReason(
        language === "en" ? "Extra Cash Inflow" : "Entrada Extra no Caixa"
      );
    }
  }

  const amountMissing = !isPositive(amount);
  const installmentMissing = {
    description: !hasText(installment.description),
    downPayment:
      !isNotNegative(installment.downPayment) ||
      !Number.isInteger(Number(installment.downPayment)),
    liability: !isWholeQuantity(installment.liability),
    monthlyPayment: !isWholeQuantity(installment.monthlyPayment),
  };
  const doodadIncomplete = onInstallments
    ? Object.values(installmentMissing).some(Boolean)
    : !hasText(reason) || amountMissing;
  const bonusIncomplete = !hasText(bonusReason) || amountMissing;
  const manualMissing = {
    salary: !isNotNegative(salary),
    perChildCost: !isNotNegative(perChildCost),
    taxes: !isNotNegative(taxes),
    otherExpenses: !isNotNegative(otherExpenses),
  };
  const manualIncomplete = Object.values(manualMissing).some(Boolean);

  const handleDoodadPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (doodadIncomplete) return;
    const ok = onInstallments
      ? onBuyOnInstallments({
          description: installment.description,
          downPayment: Number(installment.downPayment),
          liability: Number(installment.liability),
          monthlyPayment: Number(installment.monthlyPayment),
        })
      : onAdjustCash(Number(amount), "subtract", reason.trim());
    if (ok) onOpenChange(false);
  };

  const handleBonusAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (bonusIncomplete) return;
    const ok = onAdjustCash(Number(amount), "add", bonusReason.trim());
    if (ok) onOpenChange(false);
  };

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualIncomplete) return;
    onUpdateManualFields({
      salary: Number(salary),
      perChildCost: Number(perChildCost),
      expenses: {
        taxes: Number(taxes),
        otherExpenses: Number(otherExpenses),
      },
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-amber-500" />
              {language === "en"
                ? "Doodads, Cash Adjustments & Free Editing"
                : "Caprichos, Ajustes de Caixa & Edição Livre"}
            </DialogTitle>
            <Badge variant="success" className="shrink-0">
              {t.cashOnHand}: {formatCurrency(gameState.cashOnHand)}
            </Badge>
          </div>
          <DialogDescription>
            {language === "en"
              ? "Record Doodad expense cards, unexpected windfalls, or edit manual balance sheet entries."
              : "Registre cartas de Doidices/Caprichos, entradas avulsas ou edite valores da sua ficha."}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="doodad" className="text-xs gap-1">
              <ShoppingBag className="w-3.5 h-3.5" />
              {language === "en" ? "Doodad" : "Doidice"}
            </TabsTrigger>
            <TabsTrigger value="bonus" className="text-xs gap-1">
              <Wallet className="w-3.5 h-3.5" />
              {language === "en" ? "Receive Extra" : "Receber Extra"}
            </TabsTrigger>
            <TabsTrigger value="manual" className="text-xs gap-1">
              <Edit3 className="w-3.5 h-3.5" />
              {language === "en" ? "Edit Sheet" : "Editar Ficha"}
            </TabsTrigger>
          </TabsList>

          {/* DOIDICES / CAPRICHOS */}
          <TabsContent value="doodad">
            <form onSubmit={handleDoodadPay} className="space-y-4 pt-2">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">
                  {language === "en" ? "Board Doodad Presets:" : "Exemplos de Doidices do Tabuleiro:"}
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {DOODAD_PRESETS.map((item) => {
                    const itemLabel = language === "en" ? item.labelEn : item.label;
                    return (
                      <button
                        type="button"
                        key={item.label}
                        onClick={() => {
                          setOnInstallments(false);
                          setReason(`${language === "en" ? "Doodad" : "Doidice"}: ${itemLabel}`);
                          setAmount(String(item.amount));
                        }}
                        className="min-h-10 sm:min-h-0 text-xs px-3 py-1.5 rounded-lg border bg-muted/50 hover:bg-rose-500/15 hover:border-rose-500 transition-colors cursor-pointer"
                      >
                        {itemLabel} ({formatCurrency(item.amount)})
                      </button>
                    );
                  })}
                  {INSTALLMENT_PRESETS.map((item) => (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() => {
                        setOnInstallments(true);
                        setInstallment({
                          description: tr(item.label, item.labelEn),
                          downPayment: String(item.downPayment),
                          liability: String(item.liability),
                          monthlyPayment: String(item.monthlyPayment),
                        });
                      }}
                      className="min-h-10 sm:min-h-0 text-xs px-3 py-1.5 rounded-lg border bg-muted/50 hover:bg-rose-500/15 hover:border-rose-500 transition-colors cursor-pointer"
                    >
                      {tr(item.label, item.labelEn)} (
                      {formatCurrency(item.downPayment)} +{" "}
                      {tr("a prazo", "installments")})
                    </button>
                  ))}
                </div>
              </div>

              <div
                role="group"
                aria-label={tr("Forma de pagamento", "Payment method")}
                className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
              >
                {[false, true].map((value) => (
                  <button
                    type="button"
                    key={String(value)}
                    aria-pressed={onInstallments === value}
                    onClick={() => setOnInstallments(value)}
                    className={cn(
                      "min-h-10 cursor-pointer rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                      onInstallments === value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {value
                      ? tr("A prazo", "Installments")
                      : tr("À vista", "Pay in full")}
                  </button>
                ))}
              </div>

              {onInstallments ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="instDesc">
                      {tr("O que você comprou", "What you bought")}
                    </Label>
                    <Input
                      id="instDesc"
                      aria-invalid={installmentMissing.description}
                      value={installment.description}
                      onChange={(e) =>
                        setInstallment({ ...installment, description: e.target.value })
                      }
                      placeholder={tr("Ex: Lancha Nova", "e.g. New Boat")}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["downPayment", tr("Entrada ($)", "Down Payment ($)")],
                        ["liability", tr("Valor a prazo ($)", "Amount financed ($)")],
                        ["monthlyPayment", tr("Gasto mensal ($)", "Monthly payment ($)")],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field} className="space-y-1.5">
                        <Label htmlFor={`inst-${field}`}>{label}</Label>
                        <Input
                          id={`inst-${field}`}
                          aria-invalid={installmentMissing[field]}
                          type="number"
                          min={field === "downPayment" ? "0" : "1"}
                          value={installment[field]}
                          onChange={(e) =>
                            setInstallment({
                              ...installment,
                              [field]: withoutThousandsDots(e.target.value),
                            })
                          }
                          required
                        />
                      </div>
                    ))}
                  </div>
                  {/* Mostra o efeito na ficha antes de confirmar */}
                  {!doodadIncomplete && (
                    <p className="rounded-lg bg-muted/60 p-3 text-xs">
                      {tr("Obrigações", "Liabilities")}{" "}
                      <strong>+{formatCurrency(Number(installment.liability))}</strong>
                      {" • "}
                      {tr("Gastos", "Expenses")}{" "}
                      <strong>
                        +{formatCurrency(Number(installment.monthlyPayment))}
                        {t.perMonth}
                      </strong>
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="doodadReason">{language === "en" ? "Expense Description" : "Descrição do Gasto"}</Label>
                    <Input
                      id="doodadReason"
                      aria-invalid={!hasText(reason)}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="doodadAmount">{language === "en" ? "Amount to Pay from Cash ($)" : "Valor a Pagar do Caixa ($)"}</Label>
                    <Input
                      id="doodadAmount"
                      aria-invalid={amountMissing}
                      type="number"
                      min="1"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>

                </>
              )}

              <MissingDataHint show={doodadIncomplete} />

              <DialogFooter>
                <Button type="submit" variant="destructive" disabled={doodadIncomplete}>
                  {onInstallments
                    ? tr("Pagar entrada de", "Pay down payment of")
                    : tr("Pagar", "Pay")}{" "}
                  {formatCurrency(
                    Number(onInstallments ? installment.downPayment : amount) || 0
                  )}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          {/* RECEBER EXTRA */}
          <TabsContent value="bonus">
            <form onSubmit={handleBonusAdd} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="bonusReason">{language === "en" ? "Income Reason" : "Motivo do Recebimento"}</Label>
                <Input
                  id="bonusReason"
                  aria-invalid={!hasText(bonusReason)}
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                  placeholder="Ex: Inheritance, Side Hustle, Bonus..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bonusAmount">{language === "en" ? "Amount Received ($)" : "Valor Recebido ($)"}</Label>
                <Input
                  id="bonusAmount"
                  aria-invalid={amountMissing}
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <MissingDataHint show={bonusIncomplete} />

              <DialogFooter>
                <Button type="submit" variant="gold" disabled={bonusIncomplete}>
                  {language === "en" ? "Add" : "Adicionar"} +{formatCurrency(Number(amount) || 0)}{" "}
                  {language === "en" ? "to Cash" : "ao Caixa"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          {/* EDIÇÃO LIVRE (HOUSE RULES) */}
          <TabsContent value="manual">
            <form onSubmit={handleManualSave} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="manSalary">{t.salary} ($)</Label>
                  <Input
                    id="manSalary"
                    aria-invalid={manualMissing.salary}
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manChild">{t.costPerChild} ($)</Label>
                  <Input
                    id="manChild"
                    aria-invalid={manualMissing.perChildCost}
                    type="number"
                    value={perChildCost}
                    onChange={(e) => setPerChildCost(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="manTaxes">{t.taxes} ($)</Label>
                  <Input
                    id="manTaxes"
                    aria-invalid={manualMissing.taxes}
                    type="number"
                    value={taxes}
                    onChange={(e) => setTaxes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manOther">{t.otherExpenses} ($)</Label>
                  <Input
                    id="manOther"
                    aria-invalid={manualMissing.otherExpenses}
                    type="number"
                    value={otherExpenses}
                    onChange={(e) => setOtherExpenses(e.target.value)}
                  />
                </div>
              </div>

              <MissingDataHint show={manualIncomplete} />

              <DialogFooter>
                <Button type="submit" variant="cashflow" disabled={manualIncomplete}>
                  {language === "en" ? "Save Sheet Changes" : "Salvar Alterações na Ficha"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
