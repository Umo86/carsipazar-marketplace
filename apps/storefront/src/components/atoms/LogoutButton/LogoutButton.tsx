"use client"
import { signout } from "@/lib/data/customer"
import { cn } from "@/lib/utils"

type LogoutButtonProps = {
  unstyled?: boolean
  "data-testid"?: string
} & React.ButtonHTMLAttributes<HTMLButtonElement>

export const LogoutButton: React.FC<LogoutButtonProps> = ({
  unstyled,
  className,
  children,
  "data-testid": dataTestId,
}) => {
  const handleLogout = async () => {
    await signout()
  }

  return (
    <button
      onClick={handleLogout}
      className={cn(
        !unstyled && "text-[15px] px-4 py-3 text-left",
        className
      )}
      data-testid={dataTestId}
    >
      {children || "Log out"}
    </button>
  )
}
