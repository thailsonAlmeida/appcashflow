import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        // Cashflow specialized variants
        cashflow:
          "bg-cashflow-purple text-white hover:bg-cashflow-purple-light shadow-md active:scale-[0.98]",
        gold:
          "bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 shadow-md border border-amber-600 active:scale-[0.98]",
        payday:
          "bg-emerald-600 text-white font-bold hover:bg-emerald-500 shadow-lg border border-emerald-400 active:scale-[0.98] animate-pulse",
        cyan:
          "bg-cyan-600 text-white font-semibold hover:bg-cyan-500 shadow-sm active:scale-[0.98]",
      },
      size: {
        // No celular os alvos de toque têm ao menos 40px
        default: "h-11 sm:h-9 px-4 py-2",
        sm: "h-10 sm:h-8 px-3 text-xs",
        lg: "h-12 sm:h-11 rounded-xl px-6 text-base",
        xl: "h-14 rounded-xl px-8 text-lg font-bold",
        icon: "h-11 w-11 sm:h-9 sm:w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }

