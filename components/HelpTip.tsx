"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/**
 * Ajuda contextual (Heurística 10). Abre no hover, no foco e também no toque,
 * já que o Tooltip do Radix sozinho ignora telas de toque.
 */
export function HelpTip({
  text,
  className,
}: {
  text: React.ReactNode;
  className?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t.helpLabel}
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
          className={cn(
            // o ::before amplia a área de toque sem ocupar espaço no layout
            "relative inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground before:absolute before:-inset-2.5 before:content-['']",
            className
          )}
        >
          <HelpCircle className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-[16rem] text-xs leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
