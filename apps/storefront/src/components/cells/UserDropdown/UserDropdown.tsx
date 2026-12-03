"use client"

import { Divider } from '@/components/atoms/Divider/Divider';
import { LogoutButton } from '@/components/atoms/LogoutButton/LogoutButton';
import { NavigationItem } from '@/components/atoms/NavigationItem/NavigationItem';
import { Dropdown } from '@/components/molecules/Dropdown/Dropdown';
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ProfileIcon } from "@/icons"
import { useT } from "@/components/providers/Locale/LocaleProvider"
import { useState } from "react"

export const UserDropdown = ({
  isLoggedIn,
}: {
  isLoggedIn: boolean
}) => {
  const { t } = useT()
  const [open, setOpen] = useState(false)

  return (
    <div
      className="relative"
      onMouseOver={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <LocalizedClientLink
        href={isLoggedIn ? "/user" : "/login"}
        className="relative flex h-11 min-w-11 items-center justify-center gap-2 px-2.5"
        aria-label={isLoggedIn ? t("account.yourAccount") : t("account.signIn")}
        data-testid="header-account-link"
      >
        <ProfileIcon size={22} />
        <span className="hidden text-[14px] font-medium lg:inline">{t("header.account")}</span>
      </LocalizedClientLink>
      <Dropdown show={open}>
        {isLoggedIn ? (
          <div className="p-1">
            <div className="lg:w-[200px]">
              <h3 className="heading-xs border-b p-4">
                {t("account.yourAccount")}
              </h3>
            </div>
            <NavigationItem href="/user/orders">{t("account.orders")}</NavigationItem>
                        <NavigationItem href="/user/addresses">{t("account.addresses")}</NavigationItem>
            <Divider />
            <NavigationItem href="/user/settings">{t("account.settings")}</NavigationItem>
            <LogoutButton />
          </div>
        ) : (
          <div className="p-1">
            <NavigationItem href="/login">{t("account.signIn")}</NavigationItem>
            <NavigationItem href="/register">{t("account.register")}</NavigationItem>
          </div>
        )}
      </Dropdown>
    </div>
  )
}
