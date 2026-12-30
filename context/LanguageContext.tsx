"use client";

import * as React from "react";
import { DICTIONARY, Language, Translations } from "@/lib/i18n";
import { setCurrencyLocale } from "@/lib/cashflow-engine";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  restoreLanguage: () => void;
  t: Translations;
}

const LanguageContext = React.createContext<LanguageContextType>({
  language: "pt",
  setLanguage: () => {},
  restoreLanguage: () => {},
  t: DICTIONARY.pt,
});

const STORAGE_KEY = "cashflow_language_pref";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>("pt");

  // Chamado pela página depois de montar: trocar o idioma antes do fim da
  // hidratação faria os números divergirem do HTML pré-renderizado
  const restoreLanguage = React.useCallback(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Language | null;
      if (saved === "pt" || saved === "en") {
        setLanguageState(saved);
      } else if (navigator.language.toLowerCase().startsWith("en")) {
        setLanguageState("en");
      }
    } catch {
      // ignore
    }
  }, []);

  const setLanguage = React.useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, []);

  // Definido durante a renderização para que os filhos já formatem no idioma certo
  setCurrencyLocale(language);

  React.useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "pt-BR";
    const title =
      language === "en"
        ? "Cashflow: Rat Race - Digital Assistant"
        : "Cashflow: Corrida dos Ratos - Assistente Digital";
    // O Next reaplica o título dos metadados ao hidratar; mantém o traduzido
    const applyTitle = () => {
      if (document.title !== title) document.title = title;
    };
    applyTitle();
    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [language]);

  const t = React.useMemo(() => DICTIONARY[language], [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, restoreLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}

