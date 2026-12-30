"use client";

import { useLanguage } from "@/context/LanguageContext";

/** Rótulo do botão de fechar (leitores de tela) no idioma ativo. */
export function CloseLabel() {
  const { t } = useLanguage();
  return <span className="sr-only">{t.close}</span>;
}
