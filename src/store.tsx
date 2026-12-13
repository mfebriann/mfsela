import { createContext, useContext } from 'react'
import type { Item, Product, ShopSettings } from './model'

export interface Shop {
  products: Product[]
  wishlist: number[]
  cart: Item[]
  settings: ShopSettings
  reload: () => void
  subtotal: number
  toggle: (id: number) => void
  add: (p: Product, size: number) => void
  quantity: (item: Item, delta: number) => void
  remove: (item: Item) => void
  finish: (purchased: Item[]) => void
  notify: (message: string) => void
}
export const Store = createContext<Shop | null>(null)
export function useShop() {
  const store = useContext(Store)
  if (!store) throw new Error('Konteks toko tidak tersedia.')
  return store
}
