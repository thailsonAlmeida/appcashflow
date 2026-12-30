"use client";

import { useLanguage } from "@/context/LanguageContext";

/** Explica por que o botão de confirmar está bloqueado. */
export function MissingDataHint({
  show,
  message,
}: {
  show: boolean;
  message?: string;
}) {
  const { t } = useLanguage();
  if (!show) return null;
  return (
    <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
      {message ?? t.missingData}
    </p>
  );
}
