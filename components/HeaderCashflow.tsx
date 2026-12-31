"use client";

import * as React from "react";
import { CashflowGameState } from "@/types/cashflow";
import { PROFESSIONS } from "@/constants/professions";
import { DREAMS } from "@/constants/dreams";
import { getTurn } from "@/lib/turns";
import { formatCurrency } from "@/lib/cashflow-engine";
import { singleClick } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  BookOpen,
  ChevronDown,
  Coins,
  Download,
  History,
  Keyboard,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  User,
  UserCheck,
  Wallet,
} from "lucide-react";

interface HeaderCashflowProps {
  gameState: CashflowGameState;
  paydayAmount: number;
  paydayDisabled?: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onReceivePayday: () => void;
  onUpdateProfile: (data: { playerName?: string; auditorName?: string }) => void;
  onSelectProfession: (professionId: string, resetProgress: boolean) => void;
  onSelectDream: (dreamId: string) => void;
  onResetGame: () => void;
  onExportJson: () => void;
  onImportJson: (json: string) => void;
  onOpenHistoryDrawer?: () => void;
  onOpenRulesDrawer?: () => void;
  onOpenShortcutsModal?: () => void;
}

export function HeaderCashflow({
  gameState,
  paydayAmount,
  paydayDisabled,
  canUndo,
  onUndo,
  onReceivePayday,
  onUpdateProfile,
  onSelectProfession,
  onSelectDream,
  onResetGame,
  onExportJson,
  onImportJson,
  onOpenHistoryDrawer,
  onOpenRulesDrawer,
  onOpenShortcutsModal,
}: HeaderCashflowProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { language, setLanguage, t } = useLanguage();
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [pendingProfession, setPendingProfession] = React.useState<
    string | null
  >(null);

  const professionLabel = (id: string) => {
    const prof = PROFESSIONS.find((p) => p.id === id);
    if (!prof) return gameState.professionName;
    return language === "en" && prof.nameEn ? prof.nameEn : prof.name;
  };

  // Heurística 5: só pede confirmação quando há progresso a perder
  const handleProfessionChange = (id: string) => {
    if (gameState.history.length > 1 || getTurn(gameState).round > 1)
      setPendingProfession(id);
    else onSelectProfession(id, true);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result;
      if (typeof content === "string") {
        onImportJson(content);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const toolClass =
    "flex min-h-14 sm:min-h-10 min-w-0 flex-1 sm:flex-none flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-white/15 bg-white/10 px-1 sm:px-3 text-[11px] sm:text-xs font-semibold text-white transition-colors hover:bg-white/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";
  const fieldClass =
    "border-white/20 bg-black/30 text-white placeholder:text-purple-300/60 sm:text-sm";
  const labelClass =
    "flex items-center gap-1.5 text-xs font-semibold text-purple-200";

  return (
    <header className="space-y-4 rounded-3xl border border-purple-700/60 bg-gradient-to-br from-cashflow-purple-dark via-cashflow-purple to-cashflow-purple-light p-4 text-white shadow-xl sm:p-6">
      {/* Marca, fase atual e idioma */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1.5 sm:flex sm:items-center sm:gap-3 sm:space-y-0">
          <h1 className="text-2xl font-extrabold leading-none tracking-tight text-amber-400 sm:text-3xl">
            CA$HFLOW
          </h1>
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:text-xs ${
              gameState.phase === "RAT_RACE"
                ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                : "border-amber-400/50 bg-amber-500/20 text-amber-100"
            }`}
          >
            {gameState.phase === "RAT_RACE"
              ? t.phaseRatRace
              : t.phaseFastTrack}
          </span>
        </div>

        <div className="flex shrink-0 items-center rounded-full border border-white/20 bg-black/40 p-1 text-xs font-bold">
          {(["pt", "en"] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              aria-pressed={language === lang}
              title={lang === "pt" ? "Português" : "English"}
              className={`min-h-8 min-w-10 cursor-pointer rounded-full px-2.5 uppercase transition-colors ${
                language === lang
                  ? "bg-amber-400 text-slate-950"
                  : "text-purple-200 hover:text-white"
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Status principal (Heurística 1) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/15 bg-black/30 px-4 py-3">
          <div className="shrink-0 rounded-xl bg-emerald-500/20 p-2.5 text-emerald-400">
            <Wallet className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-purple-200">
              {t.cashOnHand}
            </div>
            <div className="break-words text-3xl font-extrabold leading-tight text-emerald-400">
              {formatCurrency(gameState.cashOnHand)}
            </div>
          </div>
        </div>

        {/* No celular Payday e Desfazer ficam na barra fixa do rodapé */}
        <div className="hidden items-stretch gap-3 sm:flex">
          <Button
            variant="gold"
            onClick={singleClick(onReceivePayday)}
            disabled={paydayDisabled}
            className="h-auto min-h-12 gap-2 rounded-2xl px-5 text-sm"
          >
            <Coins className="h-5 w-5" />
            Payday ({paydayAmount >= 0 ? "+" : ""}
            {formatCurrency(paydayAmount)})
          </Button>
          <Button
            variant="outline"
            disabled={!canUndo}
            onClick={onUndo}
            title={`${t.undo} (Ctrl+Z)`}
            className="h-auto min-h-12 rounded-2xl border-white/20 bg-white/10 px-4 text-white hover:bg-white/20 hover:text-white"
          >
            <Undo2 className="h-4 w-4" />
            {t.undo}
          </Button>
        </div>
      </div>

      <p className="hidden text-sm text-purple-200 sm:block">
        {gameState.phase === "RAT_RACE"
          ? t.objectiveRatRace
          : t.objectiveFastTrack}
      </p>

      {/* Dados da partida: recolhidos no celular (Heurística 8) */}
      <div className="border-t border-white/15 pt-3">
        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left sm:hidden"
        >
          <span className="min-w-0">
            <span className="block text-sm font-bold">{t.gameData}</span>
            <span className="block truncate text-xs text-purple-200">
              {gameState.playerName} · {professionLabel(gameState.professionId)}
            </span>
          </span>
          <ChevronDown
            className={`h-5 w-5 shrink-0 transition-transform ${
              detailsOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <div
          className={`${
            detailsOpen ? "grid" : "hidden"
          } grid-cols-1 gap-3 pt-3 sm:grid sm:grid-cols-2 sm:pt-0 lg:grid-cols-4`}
        >
          <div className="space-y-1.5">
            <span className={labelClass}>
              <Wallet className="h-3.5 w-3.5 text-amber-400" />
              {t.profession}
            </span>
            <Select
              value={gameState.professionId}
              onValueChange={handleProfessionChange}
            >
              <SelectTrigger className={fieldClass} aria-label={t.profession}>
                <SelectValue placeholder={t.profession} />
              </SelectTrigger>
              <SelectContent>
                {PROFESSIONS.map((prof) => (
                  <SelectItem key={prof.id} value={prof.id}>
                    {professionLabel(prof.id)} (Sal:{" "}
                    {formatCurrency(prof.salary)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="playerName" className={labelClass}>
              <User className="h-3.5 w-3.5 text-amber-400" />
              {t.player}
            </label>
            <Input
              id="playerName"
              value={gameState.playerName}
              onChange={(e) => onUpdateProfile({ playerName: e.target.value })}
              onBlur={() => {
                if (!gameState.playerName.trim()) {
                  onUpdateProfile({
                    playerName: language === "en" ? "Player 1" : "Jogador 1",
                  });
                }
              }}
              placeholder={t.player}
              className={fieldClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auditorName" className={labelClass}>
              <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
              {t.auditor}
            </label>
            <Input
              id="auditorName"
              value={gameState.auditorName}
              onChange={(e) => onUpdateProfile({ auditorName: e.target.value })}
              placeholder={t.auditorPersonAtRight}
              className={fieldClass}
            />
          </div>

          <div className="space-y-1.5">
            <span className={labelClass}>
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {t.dream}
            </span>
            <Select
              value={gameState.selectedDreamId}
              onValueChange={(val) => onSelectDream(val)}
            >
              <SelectTrigger className={fieldClass} aria-label={t.dream}>
                <SelectValue placeholder={t.dream} />
              </SelectTrigger>
              <SelectContent>
                {DREAMS.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {language === "en" && d.nameEn ? d.nameEn : d.name} (
                    {formatCurrency(d.cost)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Ferramentas com rótulo visível (Heurística 6) */}
      <div className="flex gap-1.5 sm:flex-wrap sm:justify-end sm:gap-2">
        {onOpenHistoryDrawer && (
          <button type="button" className={toolClass} onClick={onOpenHistoryDrawer}>
            <History className="h-4 w-4" />
            {t.history}
          </button>
        )}
        {onOpenRulesDrawer && (
          <button type="button" className={toolClass} onClick={onOpenRulesDrawer}>
            <BookOpen className="h-4 w-4" />
            {t.rules}
          </button>
        )}
        {onOpenShortcutsModal && (
          <button
            type="button"
            className={`${toolClass} !hidden sm:!flex`}
            onClick={onOpenShortcutsModal}
          >
            <Keyboard className="h-4 w-4" />
            {t.shortcuts}
          </button>
        )}
        <button type="button" className={toolClass} onClick={onExportJson}>
          <Download className="h-4 w-4" />
          {t.exportShort}
        </button>
        <button
          type="button"
          className={toolClass}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          {t.importShort}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleFileImport}
        />

        {/* Confirmação de Reinício */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              type="button"
              className={`${toolClass} !border-red-400/50 !bg-red-500/80 hover:!bg-red-500`}
            >
              <RotateCcw className="h-4 w-4" />
              {t.resetShort}
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.resetConfirmTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {t.resetConfirmDesc}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
              <AlertDialogAction onClick={onResetGame}>
                {t.resetConfirmAction}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Confirmação de troca de profissão */}
      <AlertDialog
        open={pendingProfession !== null}
        onOpenChange={(open) => !open && setPendingProfession(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.changeProfessionTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.changeProfessionDesc.replace(
                "{name}",
                pendingProfession ? professionLabel(pendingProfession) : ""
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingProfession) {
                  onSelectProfession(pendingProfession, true);
                }
              }}
            >
              {t.changeProfessionConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  );
}
