import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Ignora o segundo clique de um clique duplo, para não repetir o lançamento. */
export const singleClick =
  (action: () => void) => (event: { detail: number }) => {
    if (event.detail <= 1) action()
  }
