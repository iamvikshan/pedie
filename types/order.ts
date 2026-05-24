import type { Address } from './user'
import type { Database } from './database'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type OrderStatus = Enums['order_status']
export type PaymentMethod = Enums['payment_method']

export type Order = Tables['orders']['Row']
export type OrderItem = Tables['order_items']['Row']

export interface OrderWithItems extends Order {
  items: OrderItem[]
}

export interface ShippingAddress extends Address {
  full_name: string
  phone: string
  notes?: string
}
