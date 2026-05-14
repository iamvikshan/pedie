import Link from 'next/link'
import { TbPigMoney, TbShieldCheck, TbTestPipe, TbTruck } from 'react-icons/tb'

export function TrustBanner() {
  return (
    <section className='py-16 pedie-container w-full'>
      <div className='bg-surface border border-border rounded-xl p-8 md:p-12 text-center md:text-left flex flex-col md:flex-row items-center justify-between gap-8'>
        <div className='flex flex-col gap-4 max-w-md'>
          <h2 className='text-xl font-bold text-ink'>Why Buy Refurbished?</h2>
          <p className='text-ink-muted text-lg'>
            Save money while making a positive impact on the environment. Every
            device is rigorously tested to ensure premium quality.
          </p>
          <Link
            href='/about'
            className='inline-block bg-primary text-white font-medium px-6 py-3 rounded-xl w-fit mt-2 hover:bg-primary/90 transition-colors'
          >
            Learn More
          </Link>
        </div>

        <div className='grid grid-cols-2 gap-4 md:gap-6 w-full md:w-auto'>
          <div className='flex flex-col items-center md:items-start gap-2 bg-surface-variant p-4 rounded-xl border border-border'>
            <TbPigMoney className='w-8 h-8 text-primary' aria-hidden='true' />
            <span className='font-medium text-ink'>Save up to 60%</span>
          </div>
          <div className='flex flex-col items-center md:items-start gap-2 bg-surface-variant p-4 rounded-xl border border-border'>
            <TbShieldCheck
              className='w-8 h-8 text-primary'
              aria-hidden='true'
            />
            <span className='font-medium text-ink'>3-Month Warranty</span>
          </div>
          <div className='flex flex-col items-center md:items-start gap-2 bg-surface-variant p-4 rounded-xl border border-border'>
            <TbTestPipe className='w-8 h-8 text-primary' aria-hidden='true' />
            <span className='font-medium text-ink'>Quality Tested</span>
          </div>
          <div className='flex flex-col items-center md:items-start gap-2 bg-surface-variant p-4 rounded-xl border border-border'>
            <TbTruck className='w-8 h-8 text-primary' aria-hidden='true' />
            <span className='font-medium text-ink'>Fast Delivery</span>
          </div>
        </div>
      </div>
    </section>
  )
}
