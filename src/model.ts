export interface Product {
  i: number
  name: string
  family: string
  notes: string
  a: string
  b: string
  c: string
  mood: string
  time: string
  hours: string
  power: string
  counts: number[]
  art: number
  sizes: string[]
  prices: number[]
  ulasan: [string, number, string][]
}
export interface Item { id: number; size: number; qty: number }
const names = ['Senja','Embun','Laras','Rimba','Pendar','Sora','Discovery-Set','Senja-Hero','Jawa','Kayu','Segar','Floral','Rempah','Melati']
export const photo = (id: number) => '/Aset/' + String(id).padStart(2,'0') + '-' + names[id] + '.png'
export const slug = (p: Product) => p.name.toLowerCase().replaceAll(' ','-')
export const productUrl = (p: Product) => '/produk/' + slug(p)
export const number = (value: number) => value.toLocaleString('id-ID')
export const money = (value: number) => 'Rp' + number(value)
export const totalReviews = (p: Product) => p.counts.reduce((sum, count) => sum + count, 0)
export const rating = (p: Product) => p.counts.reduce((sum,count,i) => sum + (5-i)*count,0) / totalReviews(p)
export const ratingText = (p: Product) => rating(p).toFixed(1).replace('.',',')
export const soldOut = (p: Product, size: number) => p.i === 5 && size === 1
export const families = ['Semua','Kayu','Segar','Floral','Rempah','Sampel']
export const regularShipping = (subtotal: number) => subtotal >= 500000 ? 0 : 20000
export const shipping = 'Reguler Rp20.000, gratis untuk subtotal minimal Rp500.000. Ekspres Rp40.000.'
export const readStorage = (key: string): unknown[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch { return [] }
}
export const readWishlist = () => readStorage('mfsela-wishlist').filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < 7)
export const readCart = () => readStorage('mfsela-cart').filter((value): value is Item => {
  if (!value || typeof value !== 'object') return false
  const { id, size, qty } = value as Item
  return Number.isInteger(id) && id >= 0 && id < 7 && Number.isInteger(size) && size >= 0 && size <= (id === 6 ? 0 : 1) && !(id === 5 && size === 1) && Number.isSafeInteger(qty) && qty > 0
})
export const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* The current session still works. */ }
}
