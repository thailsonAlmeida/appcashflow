import * as React from "react"
import { cn } from "@/lib/utils"
import { withoutThousandsDots } from "@/lib/validation"

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, onChange, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (type === "number") {
        const clean = withoutThousandsDots(e.target.value)
        if (clean !== e.target.value) e.target.value = clean
      }
      onChange?.(e)
    }

    return (
      <input
        type={type}
        className={cn(
          "flex h-11 sm:h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-1 text-base sm:text-sm shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cashflow-purple focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-amber-500 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-rose-500",
          className
        )}
        ref={ref}
        onChange={onChange && handleChange}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }

