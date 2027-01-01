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
import { SignedNumberInput } from "@/components/ui/signed-number-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/cashflow-engine";
import {
  hasText,
  isFilled,
  isNotNegative,
  isPositive,
  isWholeQuantity,
} from "@/lib/validation";
import { MissingDataHint } from "@/components/MissingDataHint";
import { useLanguage } from "@/context/LanguageContext";
import {
  AlertTriangle,
  Building2,
  Briefcase,
  Landmark,
  Percent,
  TrendingUp,
} from "lucide-react";

interface AddAssetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "stock" | "realEstate" | "business" | "interest";
  cashOnHand: number;
  onTakeBankLoan: (amount: number) => void;
  onBuyStock: (data: {
    symbol: string;
    description?: string;
    shares: number;
    costPerShare: number;
    dividendPerShare: number;
    deductFromCash?: boolean;
  }) => boolean;
  onBuyRealEstate: (data: {
    description: string;
    downPayment: number;
    cost: number;
    mortgage: number;
    cashFlow: number;
    deductFromCash?: boolean;
  }) => boolean;
  onBuyBusiness: (data: {
    description: string;
    downPayment: number;
    cost: number;
    liability: number;
    cashFlow: number;
    deductFromCash?: boolean;
  }) => boolean;
  onAddInterest: (data: {
    description: string;
    principal: number;
    cashFlow: number;
    deductFromCash?: boolean;
  }) => boolean;
}

const STOCK_PRESETS = [
  { symbol: "ON2U", name: "Entretenimento", price: 5, div: 0 },
  { symbol: "MYT4U", name: "Eletrônicos", price: 10, div: 0 },
  { symbol: "OK4U", name: "Farmacêutica", price: 20, div: 0 },
  { symbol: "GRO4US", name: "Fundo Mútuo", price: 30, div: 0 },
  { symbol: "2BIG", name: "Energia (Dividendos)", price: 1200, div: 10 },
  { symbol: "CD-BANC", name: "Certificado Depósito", price: 4000, div: 20 },
];

const REAL_ESTATE_PRESETS = [
  {
    description: "Casa 3/2 (3 Quartos / 2 Banheiros)",
    descriptionEn: "3/2 House (3 Beds / 2 Baths)",
    cost: 65000,
    downPayment: 5000,
    mortgage: 60000,
    cashFlow: 200,
  },
  {
    description: "Casa 3/2 em Leilão (3 Quartos / 2 Banheiros)",
    descriptionEn: "3/2 Auction House (3 Beds / 2 Baths)",
    cost: 50000,
    downPayment: 0,
    mortgage: 50000,
    cashFlow: -100,
  },
  {
    description: "Condomínio 2/1 (2 Quartos / 1 Banheiro)",
    descriptionEn: "2/1 Condo (2 Beds / 1 Bath)",
    cost: 40000,
    downPayment: 4000,
    mortgage: 36000,
    cashFlow: 140,
  },
  {
    description: "Duplex (2 Unidades)",
    descriptionEn: "Duplex (2 Units)",
    cost: 75000,
    downPayment: 7000,
    mortgage: 68000,
    cashFlow: 300,
  },
  {
    description: "4-Plex (4 Unidades)",
    descriptionEn: "4-Plex (4 Units)",
    cost: 100000,
    downPayment: 15000,
    mortgage: 85000,
    cashFlow: 600,
  },
  {
    description: "8-Plex (8 Unidades)",
    descriptionEn: "8-Plex (8 Units)",
    cost: 220000,
    downPayment: 32000,
    mortgage: 188000,
    cashFlow: 1600,
  },
  {
    description: "Complexo 24 Apartamentos",
    descriptionEn: "24-Unit Apartment Complex",
    cost: 550000,
    downPayment: 50000,
    mortgage: 500000,
    cashFlow: 2800,
  },
];

export function AddAssetModal({
  open,
  onOpenChange,
  defaultTab = "realEstate",
  cashOnHand,
  onTakeBankLoan,
  onBuyStock,
  onBuyRealEstate,
  onBuyBusiness,
  onAddInterest,
}: AddAssetModalProps) {
  const { language, t } = useLanguage();
  const tr = (pt: string, en: string) => (language === "en" ? en : pt);
  const [tab, setTab] = React.useState<string>(defaultTab);
  const [deductCash, setDeductCash] = React.useState(true);

  // Stock State
  const [symbol, setSymbol] = React.useState("OK4U");
  const [shares, setShares] = React.useState("100");
  const [costPerShare, setCostPerShare] = React.useState("10");
  const [dividendPerShare, setDividendPerShare] = React.useState("0");

  // Real Estate State
  const [reDescInput, setReDesc] = React.useState<string | null>(null);
  const reDesc = reDescInput ?? tr("Casa 3/2", "3/2 House");
  const [reCost, setReCost] = React.useState("65000");
  const [reDown, setReDown] = React.useState("5000");
  const [reMortgage, setReMortgage] = React.useState("60000");
  const [reCashflow, setReCashflow] = React.useState("200");

  // Business State
  const [bizDescInput, setBizDesc] = React.useState<string | null>(null);
  const bizDesc = bizDescInput ?? tr("Lavanderia Automática", "Laundromat");
  const [bizCost, setBizCost] = React.useState("30000");
  const [bizDown, setBizDown] = React.useState("5000");
  const [bizLiability, setBizLiability] = React.useState("25000");
  const [bizCashflow, setBizCashflow] = React.useState("500");

  // Interest State
  const [intDescInput, setIntDesc] = React.useState<string | null>(null);
  const intDesc =
    intDescInput ??
    tr("Certificado de Depósito (CD)", "Certificate of Deposit (CD)");
  const [intPrincipal, setIntPrincipal] = React.useState("4000");
  const [intCashflow, setIntCashflow] = React.useState("20");

  // Ao abrir, volta para a aba pedida (ajuste de estado durante a renderização)
  const openKey = open ? defaultTab : null;
  const [lastOpenKey, setLastOpenKey] = React.useState(openKey);
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (open) setTab(defaultTab);
  }

  // Auto-calculate mortgage when cost or downpayment changes
  const handleReCostOrDownChange = (newCost: string, newDown: string) => {
    setReCost(newCost);
    setReDown(newDown);
    const c = Number(newCost) || 0;
    const d = Number(newDown) || 0;
    if (c >= d) {
      setReMortgage(String(c - d));
    }
  };

  const handleBizCostOrDownChange = (newCost: string, newDown: string) => {
    setBizCost(newCost);
    setBizDown(newDown);
    const c = Number(newCost) || 0;
    const d = Number(newDown) || 0;
    if (c >= d) {
      setBizLiability(String(c - d));
    }
  };

  // Calculate required cash for current tab
  const requiredCash = React.useMemo(() => {
    if (!deductCash) return 0;
    if (tab === "stock") {
      return Math.round((Number(shares) || 0) * (Number(costPerShare) || 0));
    }
    if (tab === "realEstate") {
      return Math.round(Number(reDown) || 0);
    }
    if (tab === "business") {
      return Math.round(Number(bizDown) || 0);
    }
    return Math.round(Number(intPrincipal) || 0);
  }, [
    deductCash,
    tab,
    shares,
    costPerShare,
    reDown,
    bizDown,
    intPrincipal,
  ]);

  // Uma entrada maior que o custo deixaria a hipoteca ou o passivo errado
  const reDownTooHigh = isPositive(reCost) && Number(reDown) > Number(reCost);
  const bizDownTooHigh =
    isPositive(bizCost) && Number(bizDown) > Number(bizCost);
  const downTooHigh =
    (tab === "realEstate" && reDownTooHigh) ||
    (tab === "business" && bizDownTooHigh);

  // Campos vazios ou inválidos de cada aba
  const missing = {
    reDesc: !hasText(reDesc),
    reCost: !isPositive(reCost),
    reDown: !isNotNegative(reDown) || reDownTooHigh,
    reMortgage: !isNotNegative(reMortgage),
    reCashflow: !isFilled(reCashflow),
    symbol: !hasText(symbol),
    shares: !isWholeQuantity(shares),
    costPerShare: !isPositive(costPerShare),
    dividendPerShare: !isNotNegative(dividendPerShare),
    bizDesc: !hasText(bizDesc),
    bizCost: !isPositive(bizCost),
    bizDown: !isNotNegative(bizDown) || bizDownTooHigh,
    bizLiability: !isNotNegative(bizLiability),
    bizCashflow: !isFilled(bizCashflow),
    intDesc: !hasText(intDesc),
    intPrincipal: !isPositive(intPrincipal),
    intCashflow: !isNotNegative(intCashflow),
  };
  const tabFields: Record<string, (keyof typeof missing)[]> = {
    realEstate: ["reDesc", "reCost", "reDown", "reMortgage", "reCashflow"],
    stock: ["symbol", "shares", "costPerShare", "dividendPerShare"],
    business: ["bizDesc", "bizCost", "bizDown", "bizLiability", "bizCashflow"],
    interest: ["intDesc", "intPrincipal", "intCashflow"],
  };
  const isIncomplete = (tabFields[tab] ?? []).some((field) => missing[field]);

  const shortfall = Math.max(0, requiredCash - cashOnHand);
  const suggestedLoan = Math.ceil(shortfall / 1000) * 1000;

  const signHint = (
    <p className="text-xs text-muted-foreground">
      {tr(
        "Fluxo negativo na carta? Toque no sinal + para trocar por −.",
        "Negative cash flow on the card? Tap the + sign to change it to −."
      )}
    </p>
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isIncomplete) return;
    let success = false;

    if (tab === "stock") {
      success = onBuyStock({
        symbol,
        shares: Number(shares),
        costPerShare: Number(costPerShare),
        dividendPerShare: Number(dividendPerShare),
        deductFromCash: deductCash,
      });
    } else if (tab === "realEstate") {
      success = onBuyRealEstate({
        description: reDesc,
        cost: Number(reCost) || 0,
        downPayment: Number(reDown) || 0,
        mortgage: Number(reMortgage) || 0,
        cashFlow: Number(reCashflow) || 0,
        deductFromCash: deductCash,
      });
    } else if (tab === "business") {
      success = onBuyBusiness({
        description: bizDesc,
        cost: Number(bizCost) || 0,
        downPayment: Number(bizDown) || 0,
        liability: Number(bizLiability) || 0,
        cashFlow: Number(bizCashflow) || 0,
        deductFromCash: deductCash,
      });
    } else if (tab === "interest") {
      success = onAddInterest({
        description: intDesc,
        principal: Number(intPrincipal) || 0,
        cashFlow: Number(intCashflow) || 0,
        deductFromCash: deductCash,
      });
    }

    if (success) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
              {language === "en" ? "Buy New Asset (Small / Big Deals)" : "Adquirir Novo Ativo (Pequenos / Grandes Negócios)"}
            </DialogTitle>
            <Badge variant="success" className="shrink-0">
              {t.cashOnHand}: {formatCurrency(cashOnHand)}
            </Badge>
          </div>
          <DialogDescription>
            {language === "en"
              ? "Record the purchase of real estate, stocks, businesses, or certificates of deposit."
              : "Registre a compra de ações, imóveis, negócios ou certificados de depósito."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
              <TabsTrigger value="realEstate" className="text-xs gap-1">
                <Building2 className="w-3.5 h-3.5" />
                <span className="min-w-0 whitespace-normal leading-tight">{t.realEstate}</span>
              </TabsTrigger>
              <TabsTrigger value="stock" className="text-xs gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span className="min-w-0 whitespace-normal leading-tight">{t.stocksCDsLabel}</span>
              </TabsTrigger>
              <TabsTrigger value="business" className="text-xs gap-1">
                <Briefcase className="w-3.5 h-3.5" />
                <span className="min-w-0 whitespace-normal leading-tight">{t.businesses}</span>
              </TabsTrigger>
              <TabsTrigger value="interest" className="text-xs gap-1">
                <Percent className="w-3.5 h-3.5" />
                <span className="min-w-0 whitespace-normal leading-tight">{t.interest}</span>
              </TabsTrigger>
            </TabsList>

            {/* ABA IMÓVEIS (BENS MATERIAIS) */}
            <TabsContent value="realEstate" className="space-y-3 pt-2">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">
                  {tr(
                    "Atalhos de Cartas Clássicas (Reconhecimento Rápido):",
                    "Classic Card Shortcuts:"
                  )}
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {REAL_ESTATE_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.description}
                      onClick={() => {
                        setReDesc(tr(preset.description, preset.descriptionEn));
                        setReCost(String(preset.cost));
                        setReDown(String(preset.downPayment));
                        setReMortgage(String(preset.mortgage));
                        setReCashflow(String(preset.cashFlow));
                      }}
                      className="min-h-10 sm:min-h-0 text-xs px-3 py-1.5 rounded-lg border bg-muted/50 hover:bg-amber-500/20 hover:border-amber-500 transition-colors cursor-pointer"
                    >
                      {tr(preset.description, preset.descriptionEn).split(" (")[0]}{" "}
                      ({tr("Entr", "Down")}:{" "}
                      {formatCurrency(preset.downPayment)})
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reDesc">
                  {tr("Descrição do Bem Material (Imóvel)", "Property Description")}
                </Label>
                <Input
                  id="reDesc"
                  aria-invalid={missing.reDesc}
                  value={reDesc}
                  onChange={(e) => setReDesc(e.target.value)}
                  placeholder={tr(
                    "Ex: Casa 3/2, Condomínio 2/1, 4-Plex...",
                    "e.g. 3/2 House, 2/1 Condo, 4-Plex..."
                  )}
                  required
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reCost">{tr("Custo Total ($)", "Total Cost ($)")}</Label>
                  <Input
                    id="reCost"
                    aria-invalid={missing.reCost}
                    type="number"
                    value={reCost}
                    onChange={(e) =>
                      handleReCostOrDownChange(e.target.value, reDown)
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reDown">
                    {tr("Pagamento Inicial / Entrada ($)", "Down Payment ($)")}
                  </Label>
                  <Input
                    id="reDown"
                    aria-invalid={missing.reDown}
                    type="number"
                    value={reDown}
                    onChange={(e) =>
                      handleReCostOrDownChange(reCost, e.target.value)
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reMortgage">{tr("Hipoteca ($)", "Mortgage ($)")}</Label>
                  <Input
                    id="reMortgage"
                    aria-invalid={missing.reMortgage}
                    type="number"
                    value={reMortgage}
                    onChange={(e) => setReMortgage(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reCashflow" className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {tr("Fluxo de Caixa Mensal ($)", "Monthly Cash Flow ($)")}
                  </Label>
                  <SignedNumberInput
                    id="reCashflow"
                    aria-invalid={missing.reCashflow}
                    value={reCashflow}
                    onValueChange={setReCashflow}
                    required
                  />
                </div>
              </div>
              {signHint}
            </TabsContent>

            {/* ABA AÇÕES / FUNDOS / CDs */}
            <TabsContent value="stock" className="space-y-3 pt-2">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">
                  {tr("Atalhos de Ações Clássicas do Jogo:", "Classic Stock Shortcuts:")}
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {STOCK_PRESETS.map((p) => (
                    <button
                      type="button"
                      key={p.symbol}
                      onClick={() => {
                        setSymbol(p.symbol);
                        setCostPerShare(String(p.price));
                        setDividendPerShare(String(p.div));
                        if (p.div > 0) setShares("1");
                      }}
                      className="min-h-10 sm:min-h-0 text-xs px-3 py-1.5 rounded-lg border bg-muted/50 hover:bg-cyan-500/20 hover:border-cyan-500 transition-colors cursor-pointer"
                    >
                      <strong>{p.symbol}</strong> ({formatCurrency(p.price)})
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="symbol">
                    {tr("Código / Nome (Ação, Fundo, CD)", "Symbol / Name (Stock, Fund, CD)")}
                  </Label>
                  <Input
                    id="symbol"
                    aria-invalid={missing.symbol}
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    placeholder={tr("Ex: OK4U, ON2U, MYT4U, 2BIG", "e.g. OK4U, ON2U, MYT4U, 2BIG")}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shares">
                    {tr("Nº de Ações / Cotas", "Number of Shares")}
                  </Label>
                  <Input
                    id="shares"
                    aria-invalid={missing.shares}
                    type="number"
                    min="1"
                    value={shares}
                    onChange={(e) => setShares(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="costPerShare">
                    {tr("Custo por Ação ($)", "Cost per Share ($)")}
                  </Label>
                  <Input
                    id="costPerShare"
                    aria-invalid={missing.costPerShare}
                    type="number"
                    min="0"
                    step="any"
                    value={costPerShare}
                    onChange={(e) => setCostPerShare(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dividendPerShare" className="text-emerald-600 dark:text-emerald-400">
                    {tr("Dividendo Mensal por Ação ($)", "Monthly Dividend per Share ($)")}
                  </Label>
                  <Input
                    id="dividendPerShare"
                    aria-invalid={missing.dividendPerShare}
                    type="number"
                    min="0"
                    step="any"
                    value={dividendPerShare}
                    onChange={(e) => setDividendPerShare(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-muted/60 flex justify-between items-center text-xs">
                <span>{tr("Custo Total da Compra:", "Total Purchase Cost:")}</span>
                <span className="font-bold text-sm">
                  {formatCurrency(
                    (Number(shares) || 0) * (Number(costPerShare) || 0)
                  )}
                </span>
              </div>
            </TabsContent>

            {/* ABA NEGÓCIOS */}
            <TabsContent value="business" className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="bizDesc">
                  {tr("Descrição do Negócio", "Business Description")}
                </Label>
                <Input
                  id="bizDesc"
                  aria-invalid={missing.bizDesc}
                  value={bizDesc}
                  onChange={(e) => setBizDesc(e.target.value)}
                  placeholder={tr(
                    "Ex: Franquia, Lavanderia, Empresa de Software...",
                    "e.g. Franchise, Laundromat, Software Company..."
                  )}
                  required
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bizCost">{tr("Custo Total ($)", "Total Cost ($)")}</Label>
                  <Input
                    id="bizCost"
                    aria-invalid={missing.bizCost}
                    type="number"
                    value={bizCost}
                    onChange={(e) =>
                      handleBizCostOrDownChange(e.target.value, bizDown)
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bizDown">
                    {tr("Pagamento Inicial ($)", "Down Payment ($)")}
                  </Label>
                  <Input
                    id="bizDown"
                    aria-invalid={missing.bizDown}
                    type="number"
                    value={bizDown}
                    onChange={(e) =>
                      handleBizCostOrDownChange(bizCost, e.target.value)
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bizLiability">
                    {tr("Obrigação / Passivo ($)", "Liability ($)")}
                  </Label>
                  <Input
                    id="bizLiability"
                    aria-invalid={missing.bizLiability}
                    type="number"
                    value={bizLiability}
                    onChange={(e) => setBizLiability(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bizCashflow" className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {tr("Fluxo de Caixa Mensal ($)", "Monthly Cash Flow ($)")}
                  </Label>
                  <SignedNumberInput
                    id="bizCashflow"
                    aria-invalid={missing.bizCashflow}
                    value={bizCashflow}
                    onValueChange={setBizCashflow}
                    required
                  />
                </div>
              </div>
              {signHint}
            </TabsContent>

            {/* ABA JUROS */}
            <TabsContent value="interest" className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="intDesc">
                  {tr("Descrição da Renda de Juros", "Interest Income Description")}
                </Label>
                <Input
                  id="intDesc"
                  aria-invalid={missing.intDesc}
                  value={intDesc}
                  onChange={(e) => setIntDesc(e.target.value)}
                  placeholder={tr(
                    "Ex: Certificado de Depósito, Título Público...",
                    "e.g. Certificate of Deposit, Government Bond..."
                  )}
                  required
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="intPrincipal">
                    {tr("Valor Principal Investido ($)", "Principal Invested ($)")}
                  </Label>
                  <Input
                    id="intPrincipal"
                    aria-invalid={missing.intPrincipal}
                    type="number"
                    value={intPrincipal}
                    onChange={(e) => setIntPrincipal(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="intCashflow" className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {tr("Juros Mensais Recebidos ($)", "Monthly Interest Received ($)")}
                  </Label>
                  <Input
                    id="intCashflow"
                    aria-invalid={missing.intCashflow}
                    type="number"
                    value={intCashflow}
                    onChange={(e) => setIntCashflow(e.target.value)}
                    required
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Heurística 9: Diagnóstico e Recuperação de Saldo Insuficiente */}
          {shortfall > 0 && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 space-y-2">
              <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <div>
                  <strong>{language === "en" ? "Insufficient Cash on Hand!" : "Saldo em caixa insuficiente!"}</strong>{" "}
                  {language === "en" ? "You need " : "Você precisa de "}
                  <strong>{formatCurrency(requiredCash)}</strong>,{" "}
                  {language === "en" ? "but have " : "mas tem "}
                  <strong>{formatCurrency(cashOnHand)}</strong>{" "}
                  ({language === "en" ? "short by " : "faltam "}
                  {formatCurrency(shortfall)}).
                </div>
              </div>
              <Button
                type="button"
                variant="gold"
                size="sm"
                className="h-auto min-h-11 w-full whitespace-normal py-2 text-xs"
                onClick={() => onTakeBankLoan(suggestedLoan)}
              >
                <Landmark className="w-3.5 h-3.5" />
                {language === "en"
                  ? `Borrow ${formatCurrency(suggestedLoan)} from Bank (+${formatCurrency(suggestedLoan * 0.1)}/mo in expenses)`
                  : `Pegar Empréstimo Bancário de ${formatCurrency(suggestedLoan)} (+${formatCurrency(suggestedLoan * 0.1)}/mês nos gastos)`}
              </Button>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="deductCash"
              checked={deductCash}
              onChange={(e) => setDeductCash(e.target.checked)}
              className="rounded border-input h-5 w-5 shrink-0 accent-purple-800 cursor-pointer"
            />
            <Label htmlFor="deductCash" className="text-xs cursor-pointer">
              {language === "en"
                ? `Deduct down payment (${formatCurrency(requiredCash)}) from Cash on Hand automatically`
                : `Descontar valor de entrada (${formatCurrency(requiredCash)}) do Caixa em Mãos automaticamente`}
            </Label>
          </div>

          <MissingDataHint
            show={isIncomplete}
            message={downTooHigh ? t.downOverCost : undefined}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.cancel}
            </Button>
            <Button
              type="submit"
              variant="cashflow"
              disabled={isIncomplete || (shortfall > 0 && deductCash)}
            >
              {language === "en" ? "Confirm Acquisition" : "Confirmar Aquisição"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

