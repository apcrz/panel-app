import type { ComponentProps } from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface SettingsFieldProps extends ComponentProps<typeof Input> {
  label: string
}

function SettingsField({ label, className, ...props }: SettingsFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
        {label}
      </label>
      <Input className={cn("font-medium", className)} {...props} />
    </div>
  )
}

export { SettingsField }
