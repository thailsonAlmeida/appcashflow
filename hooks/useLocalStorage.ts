"use client";

import { useState, useEffect, useCallback } from "react";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isHydrated, setIsHydrated] = useState(false);

  // O localStorage só existe no navegador, então a leitura acontece após montar
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        setStoredValue(JSON.parse(item));
      }
    } catch (error) {
      console.error(`Erro ao ler localStorage [${key}]:`, error);
    } finally {
      setIsHydrated(true);
    }
  }, [key]);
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

