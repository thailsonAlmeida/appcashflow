"use client";

import { useState, useEffect, useCallback } from "react";

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  /** Devolve null quando o conteúdo salvo não pode ser usado */
  parse?: (raw: unknown) => T | null
) {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isHydrated, setIsHydrated] = useState(false);

  // O localStorage só existe no navegador, então a leitura acontece após montar
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        const raw = JSON.parse(item);
        const value = parse ? parse(raw) : (raw as T);
        if (value === null) {
          // Guarda uma cópia antes de seguir com o valor inicial
          window.localStorage.setItem(`${key}_backup`, item);
        } else {
          setStoredValue(value);
        }
      }
    } catch (error) {
      console.error(`Erro ao ler localStorage [${key}]:`, error);
    } finally {
      setIsHydrated(true);
    }
  }, [key, parse]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      try {
        setStoredValue((prev) => {
          const valueToStore =
            value instanceof Function ? value(prev) : value;
          if (typeof window !== "undefined") {
            window.localStorage.setItem(key, JSON.stringify(valueToStore));
          }
          return valueToStore;
        });
      } catch (error) {
        console.error(`Erro ao salvar no localStorage [${key}]:`, error);
      }
    },
    [key]
  );

  return { value: storedValue, setValue, isHydrated };
}

