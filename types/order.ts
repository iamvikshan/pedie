import type { Database } from './database'
import { z } from 'zod'
import { shippingAddressSchema } from './schemas'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type OrderStatus = Enums['order_status']
export type PaymentMethod = Enums['payment_method']

export type Order = Tables['orders']['Row']
export type OrderItem = Tables['order_items']['Row']

export type ShippingAddress = z.infer<typeof shippingAddressSchema>
