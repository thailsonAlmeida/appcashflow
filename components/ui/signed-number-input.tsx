"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";

interface SignedNumberInputProps
  extends Omit<InputProps, "value" | "onChange" | "type"> {
  /** Número digitado; "-" sozinho é um negativo ainda sem valor (inválido) */
  value: string;
  onValueChange: (value: string) => void;
}

/**
 * Campo que aceita negativo com um botão de sinal, porque o teclado
 * numérico de vários celulares não tem a tecla de menos.
 */
export function SignedNumberInput({
  value,
  onValueChange,
  className,
  ...props
}: SignedNumberInputProps) {
  const { language } = useLanguage();
  const isNegative = value.startsWith("-");
  const digits = isNegative ? value.slice(1) : value;
  const setSign = (negative: boolean) =>
    onValueChange(negative ? `-${digits}` : digits);

  return (
    <div className="flex gap-1.5">
      <Button
        type="button"
        variant="outline"
        aria-pressed={isNegative}
        aria-label={language === "en" ? "Negative value" : "Valor negativo"}
        onClick={() => setSign(!isNegative)}
        className={cn(
          "h-11 w-11 shrink-0 px-0 text-xl font-bold sm:h-9 sm:w-9",
          isNegative
            ? "border-rose-500 text-rose-600 dark:text-rose-400"
            : "text-emerald-600 dark:text-emerald-400"
        )}
      >
        {isNegative ? "−" : "+"}
      </Button>
      <Input
        {...props}
        type="number"
        className={className}
        value={digits}
        onKeyDown={(e) => {
          if (e.key !== "-" && e.key !== "+") return;
          e.preventDefault();
          setSign(e.key === "-");
        }}
        onChange={(e) => {
          const typed = e.target.value;
          onValueChange(
            isNegative && !typed.startsWith("-") ? `-${typed}` : typed
          );
        }}
      />
    </div>
  );
}
