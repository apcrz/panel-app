import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, ...props }: InputPrimitive.Props) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "flex h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1 text-sm text-zinc-50 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700",
        className
      )}
      {...props}
    />
  )
}

export { Input }
