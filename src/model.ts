export interface Product {
  i: number
  slug?: string
  category?: string
  description?: string
  images?: string[]
  stock?: number[]
  replies?: Record<string,string>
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
export interface ShopSettings {
  name:string; email:string; hours:string; regular:number; express:number; free:number; low:number;
  announcement:string; showAnnouncement:boolean
}
export const defaultSettings:ShopSettings = {
  name:'MFSÉLA',email:'',hours:'Senin–Jumat, 09.00–17.00 WIB',regular:20000,express:40000,free:500000,low:20,
  announcement:'Gratis ongkir reguler mulai Rp500.000',showAnnouncement:true,
}
export interface Item { id: number; size: number; qty: number }
const names = ['Senja','Embun','Laras','Rimba','Pendar','Sora','Discovery-Set','Senja-Hero','Jawa','Kayu','Segar','Floral','Rempah','Melati']
export const photo = (id: number) => '/Aset/' + String(id).padStart(2,'0') + '-' + names[id] + '.png'
export const productPhoto = (p: Product) => p.images?.[0] ?? photo(p.i)
export const slug = (p: Product) => p.slug ?? p.name.toLowerCase().replaceAll(' ','-')
export const adminPreview = import.meta.env.VITE_MFSELA_ADMIN_PREVIEW === 'true'
export const storefrontHome = adminPreview ? '/toko' : '/'
export const productUrl = (p: Product) => '/produk/' + slug(p)
export const number = (value: number) => value.toLocaleString('id-ID')
export const money = (value: number) => 'Rp' + number(value)
export const totalReviews = (p: Product) => p.counts.reduce((sum, count) => sum + count, 0)
export const rating = (p: Product) => p.counts.reduce((sum,count,i) => sum + (5-i)*count,0) / (totalReviews(p) || 1)
export const ratingText = (p: Product) => rating(p).toFixed(1).replace('.',',')
export const soldOut = (p: Product, size: number) => (p.stock?.[size] ?? (p.i===5&&size===1?0:Infinity))<=0
export const families = ['Semua','Kayu','Segar','Floral','Rempah','Sampel']
export const regularShipping = (subtotal:number,settings:ShopSettings) => subtotal >= settings.free ? 0 : settings.regular
export const shipping = (settings:ShopSettings) => 'Reguler '+money(settings.regular)+', gratis untuk subtotal minimal '+money(settings.free)+'. Ekspres '+money(settings.express)+'.'
export const readStorage = (key: string): unknown[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch { return [] }
}
export const readWishlist = () => readStorage('mfsela-wishlist').filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0)
export const readCart = () => readStorage('mfsela-cart').filter((value): value is Item => {
  if (!value || typeof value !== 'object') return false
  const { id, size, qty } = value as Item
  return Number.isInteger(id) && id >= 0 && Number.isInteger(size) && size >= 0 && size < 12 && Number.isSafeInteger(qty) && qty > 0
})
export const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* The current session still works. */ }
}
