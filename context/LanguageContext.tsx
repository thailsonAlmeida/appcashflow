"use client";

import * as React from "react";
import { DICTIONARY, Language, Translations } from "@/lib/i18n";
import { setCurrencyLocale } from "@/lib/cashflow-engine";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const LanguageContext = React.createContext<LanguageContextType>({
  language: "pt",
  setLanguage: () => {},
  t: DICTIONARY.pt,
});

const STORAGE_KEY = "cashflow_language_pref";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>("pt");

  // A preferência só existe no navegador, então é lida após montar
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Language | null;
      if (saved === "pt" || saved === "en") {
        setLanguageState(saved);
      } else {
        const browserLang = navigator.language.toLowerCase();
        if (browserLang.startsWith("en")) {
          setLanguageState("en");
        }
      }
    } catch {
      // ignore
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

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
  }, [language]);

  const t = React.useMemo(() => DICTIONARY[language], [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}

