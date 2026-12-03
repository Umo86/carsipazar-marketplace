import { Suspense } from "react"
import { RouteFallback } from "@/components/molecules/RouteFallback/RouteFallback"
import { RegisterForm } from '@/components/molecules/RegisterForm/RegisterForm';
import { retrieveCustomer } from "@/lib/data/customer"
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { getMessages } from '@/lib/i18n/server';
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  return {
    title: getMessages(locale).t("auth.createAccount"),
    robots: { index: false, follow: false },
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: "/register", locale }),
  }
}

export default function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <RegisterPageContent params={params} />
    </Suspense>
  )
}

async function RegisterPageContent({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const user = await retrieveCustomer()

  if (user) {
    redirect(`/${locale}/user`)
  }

  return <RegisterForm />
}
