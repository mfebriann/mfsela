import type { Product, ShopSettings } from '../model'

export type Variant = {size:string; sku:string; price:number; stock:number}
export type ProductStatus = 'draft'|'active'|'inactive'
export type AdminProduct = Omit<Product,'sizes'|'prices'|'stock'> & {
  slug:string; category:string; description:string; images:string[]; status:ProductStatus; variants:Variant[]
}
export type OrderStatus = 'Baru'|'Diproses'|'Dikirim'|'Selesai'
export type OrderLine = {id:number;size:number;qty:number;name:string;label:string;price:number;image:string}
export type Order = {
  id:string; createdAt:string; total:number; subtotal:number; discount:number; delivery:number;
  service:'regular'|'express'; promo:string; status:OrderStatus; tracking:string; items:OrderLine[];
  recipient:{name:string;email:string;phone:string;address:string;city:string;postal:string}
}
export type Promo = {code:string;kind:'percentage'|'fixed';discount:number;minimum:number;quota:number;begins:string;ends:string;active:boolean}
export type Profile = {name:string;email:string;phone:string;avatar:string;role:string}
export type Session = {authenticated:boolean;setup:boolean;needsSiteSignIn:boolean;email:string;profile:Profile|null}
export type Data = {products:AdminProduct[];orders:Order[];promo:Promo;settings:ShopSettings;
  replies:Record<string,{text:string;date:string}>;adjustments:{sku:string;before:number;after:number;reason:string;date:string}[]}
