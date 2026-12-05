export default function RefundRequiredPage() {
  return (
    <main className='mx-auto max-w-xl space-y-4 px-6 py-16'>
      <h1 className='text-2xl font-bold'>Payment received · refund required</h1>
      <p>
        Your PayPal payment was received but could not be applied to the order.
        Please do not pay again. Our team will review the payment for a refund.
      </p>
    </main>
  )
}
