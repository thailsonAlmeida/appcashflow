"use client";

import * as React from "react";
import { useCashflowGame } from "@/hooks/useCashflowGame";
import { useLanguage } from "@/context/LanguageContext";
import { HeaderCashflow } from "@/components/HeaderCashflow";
import { FreedomProgressBar } from "@/components/FreedomProgressBar";
import { QuickActionBar } from "@/components/QuickActionBar";
import { MobileActionBar } from "@/components/MobileActionBar";
import { TurnBar } from "@/components/TurnBar";
import { getTurn } from "@/lib/turns";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { IncomeSection } from "@/components/rat-race/IncomeSection";
import { ExpenseSection } from "@/components/rat-race/ExpenseSection";
import { BalanceSection } from "@/components/rat-race/BalanceSection";
import { FastTrackSheet } from "@/components/fast-track/FastTrackSheet";
import { AddAssetModal } from "@/components/rat-race/modals/AddAssetModal";
import { LoanModal } from "@/components/rat-race/modals/LoanModal";
import { PayDebtModal } from "@/components/rat-race/modals/PayDebtModal";
import { SellAssetModal } from "@/components/rat-race/modals/SellAssetModal";
import { CashAdjustmentModal } from "@/components/rat-race/modals/CashAdjustmentModal";
import { HistoryDrawer } from "@/components/drawer/HistoryDrawer";
import { GameRulesDrawer } from "@/components/drawer/GameRulesDrawer";
import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/cashflow-engine";
import { getProfessionName } from "@/constants/professions";
import {
  FileSpreadsheet,
  LayoutGrid,
  Printer,
} from "lucide-react";

const MOBILE_QUERY = "(max-width: 639px)";

function subscribeMobile(onChange: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export default function Home() {
  const { language, t, restoreLanguage } = useLanguage();
  React.useEffect(() => restoreLanguage(), [restoreLanguage]);
  const {
    gameState,
    isHydrated,
    ratRaceMetrics,
    fastTrackMetrics,
    canUndo,
    savedSlots,
    actions,
  } = useCashflowGame();
  const professionName = getProfessionName(gameState.professionId, language);

  // Estados de abertura dos Modais e Gavetas
  const [addAssetOpen, setAddAssetOpen] = React.useState(false);
  const [addAssetTab, setAddAssetTab] = React.useState<
    "stock" | "realEstate" | "business" | "interest"
  >("realEstate");
  const [sellAssetOpen, setSellAssetOpen] = React.useState(false);
  const [loanOpen, setLoanOpen] = React.useState(false);
  const [payDebtOpen, setPayDebtOpen] = React.useState(false);
  const [cashAdjustOpen, setCashAdjustOpen] = React.useState(false);
  const [cashAdjustTab, setCashAdjustTab] = React.useState<
    "doodad" | "bonus" | "manual"
  >("doodad");
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [actionsOpen, setActionsOpen] = React.useState(false);

  // No celular a ficha abre dividida por seção; no desktop, completa
  const isMobile = React.useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  );
  const [chosenView, setChosenView] = React.useState<string | null>(null);
  const view = chosenView ?? (isMobile ? "cards" : "sheet");

  const handleOpenAddAsset = React.useCallback(
    (tab: "stock" | "realEstate" | "business" | "interest" = "realEstate") => {
      setAddAssetTab(tab);
      setAddAssetOpen(true);
    },
    []
  );

  const handleOpenCashAdjust = React.useCallback(
    (tab: "doodad" | "bonus" | "manual" = "doodad") => {
      setCashAdjustTab(tab);
      setCashAdjustOpen(true);
    },
    []
  );

  // Atalhos de Teclado Globais (Heurística 7 de Nielsen)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      // Não dispara atalhos sobre botões, listas ou janelas abertas
      if (isInput || target.closest("button,[role=dialog],[role=alertdialog],[role=listbox]")) {
        return;
      }

      // Desfazer (Ctrl+Z / Cmd+Z)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        actions.undo();
        return;
      }

      // Preserva os atalhos do navegador (Ctrl+R, Ctrl+A...)
      // Tecla segurada não repete o atalho
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      // Atalhos de tecla única
      const key = e.key.toLowerCase();
      if (e.key === " " || key === "spacebar") {
        e.preventDefault();
        actions.receivePayday();
      } else if (key === "a") {
        e.preventDefault();
        handleOpenAddAsset("realEstate");
      } else if (key === "e") {
        e.preventDefault();
        setLoanOpen(true);
      } else if (key === "q") {
        e.preventDefault();
        setPayDebtOpen(true);
      } else if (key === "m") {
        e.preventDefault();
        setSellAssetOpen(true);
      } else if (key === "d") {
        e.preventDefault();
        handleOpenCashAdjust("doodad");
      } else if (key === "h") {
        e.preventDefault();
        setHistoryOpen(true);
      } else if (key === "r") {
        e.preventDefault();
        setRulesOpen(true);
      } else if (e.key === "?" || key === "/") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [actions, handleOpenAddAsset, handleOpenCashAdjust]);

  const currentPaydayAmount =
    gameState.phase === "RAT_RACE"
      ? ratRaceMetrics.monthlyCashFlow
      : fastTrackMetrics.currentCashflowDayIncome ||
        (Math.round(ratRaceMetrics.passiveIncome / 1000) * 1000 ||
          ratRaceMetrics.passiveIncome) * 100;

  const charityCost = Math.round(ratRaceMetrics.totalIncome * 0.1);
  const hasExited = gameState.fastTrack.initialCashflowDayIncome > 0;
  // Espiar a Pista Rápida sem ter saído da corrida é somente leitura
  const paydayDisabled = gameState.phase === "FAST_TRACK" && !hasExited;

  const turnBarProps = {
    turn: getTurn(gameState),
    onEndTurn: actions.endTurn,
    onCorrectRound: actions.correctRound,
  };

  const quickActions = (onDone?: () => void) => (
    <QuickActionBar
      childrenCount={gameState.ratRace.childrenCount}
      perChildCost={gameState.ratRace.perChildCost}
      totalExpenses={ratRaceMetrics.totalExpenses}
      charityCost={charityCost}
      onOpenAddAsset={handleOpenAddAsset}
      onOpenSellAsset={() => setSellAssetOpen(true)}
      onOpenLoan={() => setLoanOpen(true)}
      onOpenPayDebt={() => setPayDebtOpen(true)}
      onOpenCashAdjust={handleOpenCashAdjust}
      onAddChild={actions.addChild}
      onPayDownsized={actions.payDownsized}
      onPayCharity={actions.payCharity}
      onDone={onDone}
    />
  );

  return (
    <div className="flex-1 w-full bg-background text-foreground p-3 pb-48 sm:p-5 md:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Cabeçalho exclusivo para impressão (A4) */}
        <div className="hidden print-only mb-4 border-b-2 border-black pb-2">
          <div className="flex justify-between items-baseline">
            <h1 className="text-xl font-black uppercase">
              CASHFLOW • {language === "en" ? "Official Financial Statement" : "Balanço Econômico Oficial"}
            </h1>
            <span className="text-xs font-semibold">
              {language === "en" ? "Date: " : "Data: "}
              {isHydrated
                ? new Date().toLocaleDateString(language === "en" ? "en-US" : "pt-BR")
                : ""}
            </span>
          </div>
          <div className="flex justify-between text-xs mt-1">
            <span>
              {t.player}: <strong>{gameState.playerName}</strong>
            </span>
            <span>
              {t.profession}: <strong>{professionName}</strong>
            </span>
            <span>
              {t.auditor}: <strong>{gameState.auditorName || "—"}</strong>
            </span>
            <span>
              {t.cashOnHand}: <strong>{formatCurrency(gameState.cashOnHand)}</strong>
            </span>
          </div>
        </div>

        {/* 1. HUD Superior (HeaderCashflow) */}
        <div className="no-print">
          <HeaderCashflow
            gameState={gameState}
            paydayAmount={currentPaydayAmount}
            paydayDisabled={paydayDisabled}
            canUndo={canUndo}
            onUndo={actions.undo}
            onReceivePayday={actions.receivePayday}
            onUpdateProfile={actions.updateProfile}
            onSelectProfession={actions.selectProfession}
            onSelectDream={actions.selectDream}
            onResetGame={() => actions.resetGame()}
            onExportJson={actions.exportGameJson}
            onImportJson={actions.importGameJson}
            onOpenHistoryDrawer={() => setHistoryOpen(true)}
            onOpenRulesDrawer={() => setRulesOpen(true)}
            onOpenShortcutsModal={() => setShortcutsOpen(true)}
          />
        </div>

        {/* Marcação de rodada (no celular fica na barra do rodapé) */}
        <div className="no-print hidden rounded-2xl border bg-card px-4 py-2.5 shadow-sm sm:block">
          <TurnBar {...turnBarProps} />
        </div>

        {/* 2. Termômetro de Liberdade Financeira (Heurística 1) */}
        <div className="no-print">
          <FreedomProgressBar
            metrics={ratRaceMetrics}
            phase={gameState.phase}
            hasExited={hasExited}
            onEnterFastTrack={actions.enterFastTrack}
            onSwitchPhaseView={actions.setPhase}
          />
        </div>

        {gameState.phase === "RAT_RACE" ? (
          <>
            {/* 3. Barra de Ações Rápidas de 1 Toque (Heurística 7) */}
            <div className="no-print">{quickActions()}</div>

            {/* 4. Alternador de Visualização: Ficha Completa vs Por Seção (Mobile) */}
            <Tabs value={view} onValueChange={setChosenView} className="w-full">
              <div className="no-print mb-3 flex items-center justify-between gap-2">
                <TabsList>
                  <TabsTrigger value="cards" className="gap-1.5 text-xs sm:text-sm">
                    <LayoutGrid className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">{t.tabbedView}</span>
                    <span className="sm:hidden">{t.mobileTabsShort}</span>
                  </TabsTrigger>
                  <TabsTrigger value="sheet" className="gap-1.5 text-xs sm:text-sm">
                    <FileSpreadsheet className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">{t.fullSheetView}</span>
                    <span className="sm:hidden">{t.mobileSheetShort}</span>
                  </TabsTrigger>
                </TabsList>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  aria-label={t.printSheet}
                >
                  <Printer className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.printSheet}</span>
                </Button>
              </div>

              {/* MODO 1: FICHA DE PAPEL COMPLETA (Idêntico a balanco-economico.jpeg) */}
              {/* Sempre montada para que a impressão funcione em qualquer visão */}
              <TabsContent
                value="sheet"
                forceMount
                className="space-y-6 data-[state=inactive]:hidden print:data-[state=inactive]:block"
              >
                <div className="space-y-5 sm:space-y-6 sm:rounded-3xl sm:border sm:bg-card sm:p-6 sm:shadow-sm">
                  {/* Título Central da Folha */}
                  <div className="flex flex-col justify-between gap-1 border-b pb-3 sm:flex-row sm:items-baseline sm:gap-2">
                    <h2 className="text-lg font-extrabold tracking-tight text-cashflow-purple dark:text-amber-400 sm:text-2xl">
                      {t.appTitle} • {t.phaseRatRace}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {t.profession}: <strong>{professionName}</strong> |{" "}
                      {t.player}: <strong>{gameState.playerName}</strong>
                    </span>
                  </div>

                  {/* Seção Superior: Ingresso + Auditor + Ingresso Passivo */}
                  <IncomeSection
                    gameState={gameState}
                    metrics={ratRaceMetrics}
                    onOpenAddAsset={handleOpenAddAsset}
                    onRemoveInterest={(id) =>
                      actions.removeInterestItem(id, true)
                    }
                  />

                  {/* Seção Intermediária: Gastos + Filhos + Fluxo de Caixa Mensal */}
                  <ExpenseSection
                    gameState={gameState}
                    metrics={ratRaceMetrics}
                    onAddChild={actions.addChild}
                    onRemoveChild={actions.removeChild}
                    onReceivePayday={actions.receivePayday}
                    onOpenPayDebt={() => setPayDebtOpen(true)}
                  />

                  {/* Seção Inferior: Balanço Patrimonial (Ativos e Obrigações) */}
                  <BalanceSection
                    gameState={gameState}
                    metrics={ratRaceMetrics}
                    onOpenAddAsset={handleOpenAddAsset}
                    onOpenSellAsset={() => setSellAssetOpen(true)}
                    onOpenPayDebt={() => setPayDebtOpen(true)}
                    onOpenLoan={() => setLoanOpen(true)}
                  />
                </div>
              </TabsContent>

              {/* MODO 2: VISÃO POR ABAS COMPACTAS (Ideal para telas menores) */}
              <TabsContent value="cards" className="no-print">
                <Tabs defaultValue="income" className="w-full">
                  {/* Fixa no topo: a seção atual e os totais ficam sempre visíveis */}
                  <div className="sticky top-0 z-30 -mx-1 mb-2 bg-background/95 px-1 py-2 backdrop-blur">
                    <TabsList className="grid w-full grid-cols-3">
                      {(
                        [
                          ["income", t.tabIncome, ratRaceMetrics.totalIncome],
                          ["expenses", t.tabExpenses, ratRaceMetrics.totalExpenses],
                          ["balance", t.tabBalance, ratRaceMetrics.totalAssetsCost],
                        ] as const
                      ).map(([value, label, total]) => (
                        <TabsTrigger key={value} value={value} className="flex-col px-1 py-1.5">
                          <span className="text-xs">{label}</span>
                          <span className="max-w-full truncate text-sm font-extrabold">
                            {formatCurrency(total)}
                          </span>
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>

                  <TabsContent value="income">
                    <IncomeSection
                      gameState={gameState}
                      metrics={ratRaceMetrics}
                      onOpenAddAsset={handleOpenAddAsset}
                      onRemoveInterest={(id) =>
                        actions.removeInterestItem(id, true)
                      }
                    />
                  </TabsContent>

                  <TabsContent value="expenses">
                    <ExpenseSection
                      gameState={gameState}
                      metrics={ratRaceMetrics}
                      onAddChild={actions.addChild}
                      onRemoveChild={actions.removeChild}
                      onReceivePayday={actions.receivePayday}
                      onOpenPayDebt={() => setPayDebtOpen(true)}
                    />
                  </TabsContent>

                  <TabsContent value="balance">
                    <BalanceSection
                      gameState={gameState}
                      metrics={ratRaceMetrics}
                      onOpenAddAsset={handleOpenAddAsset}
                      onOpenSellAsset={() => setSellAssetOpen(true)}
                      onOpenPayDebt={() => setPayDebtOpen(true)}
                      onOpenLoan={() => setLoanOpen(true)}
                    />
                  </TabsContent>
                </Tabs>
              </TabsContent>
            </Tabs>
          </>
        ) : (
          /* FASE 2 DO JOGO: FOLHA DA PISTA RÁPIDA (saida-corrida-dos-ratos.jpeg) */
          <FastTrackSheet
            gameState={gameState}
            ratRaceMetrics={ratRaceMetrics}
            fastTrackMetrics={fastTrackMetrics}
            onReceivePayday={actions.receivePayday}
            onBuyFastTrackBusiness={actions.buyFastTrackBusiness}
            onRemoveFastTrackBusiness={actions.removeFastTrackBusiness}
            onPurchaseDream={actions.purchaseDream}
            onAdjustCash={actions.adjustCash}
            onBackToRatRace={() => actions.setPhase("RAT_RACE")}
          />
        )}

        <MobileActionBar
          cashOnHand={gameState.cashOnHand}
          paydayAmount={currentPaydayAmount}
          paydayDisabled={paydayDisabled}
          canUndo={canUndo}
          onUndo={actions.undo}
          onReceivePayday={actions.receivePayday}
          onOpenActions={
            gameState.phase === "RAT_RACE"
              ? () => setActionsOpen(true)
              : undefined
          }
        >
          <TurnBar {...turnBarProps} className="mb-2 border-b pb-2" />
        </MobileActionBar>

        <Sheet open={actionsOpen} onOpenChange={setActionsOpen}>
          <SheetContent side="bottom" className="overflow-y-auto">
            <SheetHeader className="sr-only">
              <SheetTitle>{t.boardActions}</SheetTitle>
              <SheetDescription>{t.boardActions}</SheetDescription>
            </SheetHeader>
            <div className="pt-8">{quickActions(() => setActionsOpen(false))}</div>
          </SheetContent>
        </Sheet>

        {/* MODAIS DA CORRIDA DOS RATOS */}
        <AddAssetModal
          open={addAssetOpen}
          onOpenChange={setAddAssetOpen}
          defaultTab={addAssetTab}
          cashOnHand={gameState.cashOnHand}
          onTakeBankLoan={actions.takeBankLoan}
          onBuyStock={actions.buyStock}
          onBuyRealEstate={actions.buyRealEstate}
          onBuyBusiness={actions.buyBusiness}
          onAddInterest={actions.addInterestItem}
        />

        <LoanModal
          open={loanOpen}
          onOpenChange={setLoanOpen}
          currentBankLoan={gameState.ratRace.liabilities.bankLoans}
          cashOnHand={gameState.cashOnHand}
          onTakeLoan={actions.takeBankLoan}
        />

        <PayDebtModal
          open={payDebtOpen}
          onOpenChange={setPayDebtOpen}
          gameState={gameState}
          onPayDebt={actions.payOffDebt}
          onPayInstallment={actions.payOffInstallment}
        />

        <SellAssetModal
          open={sellAssetOpen}
          onOpenChange={setSellAssetOpen}
          gameState={gameState}
          onSellStock={actions.sellStock}
          onSplitStock={actions.splitStock}
          onSellRealEstate={actions.sellRealEstate}
          onSellBusiness={actions.sellBusiness}
        />

        <CashAdjustmentModal
          open={cashAdjustOpen}
          onOpenChange={setCashAdjustOpen}
          defaultTab={cashAdjustTab}
          gameState={gameState}
          onAdjustCash={actions.adjustCash}
          onBuyOnInstallments={actions.buyOnInstallments}
          onUpdateManualFields={actions.updateManualRatRaceFields}
        />

        {/* GAVETAS LATERAIS (Histórico/Slots & Regras) */}
        <HistoryDrawer
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          gameState={gameState}
          savedSlots={savedSlots}
          onSaveSlot={actions.saveCurrentToSlots}
          onLoadSlot={actions.loadSlot}
          onDeleteSlot={actions.deleteSlot}
        />

        <GameRulesDrawer open={rulesOpen} onOpenChange={setRulesOpen} />

        {/* MODAL DE ATALHOS DE TECLADO (Heurística 7) */}
        <KeyboardShortcutsModal
          open={shortcutsOpen}
          onOpenChange={setShortcutsOpen}
        />
      </div>
    </div>
  );
}
