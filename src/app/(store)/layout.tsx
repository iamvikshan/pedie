import { Header } from "@/app/(store)/_components/header"
import { Footer } from "@/app/(store)/_components/footer"
import { BagDrawer } from "@/app/(store)/_components/bag-drawer"
import { Toaster } from "@/app/(store)/_components/toaster"
import { BetaWarning } from "@/app/(store)/_components/beta-warning"
import { getCartBySessionId, getCartByUserId } from "@data/cart"
import { getSessionId } from "@lib/session"
import { getUser } from "@lib/auth"

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getUser()
  const sessionId = await getSessionId()

  let cart = null
  if (user) {
    cart = await getCartByUserId(user.id)
  } else if (sessionId) {
    cart = await getCartBySessionId(sessionId)
  }

  const itemCount =
    cart?.items.reduce((sum, item) => sum + (item.quantity ?? 1), 0) ?? 0

  return (
    <>
      <Header itemCount={itemCount} />
      <main className='flex-1'>{children}</main>
      <Footer />
      <BagDrawer />
      <Toaster />
      <BetaWarning />
    </>
  )
}
