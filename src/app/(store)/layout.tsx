import { Header } from "@/app/(store)/_components/header"
import { Footer } from "@/app/(store)/_components/footer"
import { BagDrawer } from "@/app/(store)/_components/bag-drawer"
import { Toaster } from "@/app/(store)/_components/toaster"
import { BetaWarning } from "@/app/(store)/_components/beta-warning"

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Header />
      <main className='flex-1'>{children}</main>
      <Footer />
      <BagDrawer />
      <Toaster />
      <BetaWarning />
    </>
  )
}
