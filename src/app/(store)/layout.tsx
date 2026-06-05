import { Header } from '@components/layout/header'
import { Footer } from '@components/layout/footer'
import { BagDrawer } from '@components/bag/bagDrawer'
import { Toaster } from '@components/ui/toaster'
import { BetaWarning } from '@components/layout/betaWarning'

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
