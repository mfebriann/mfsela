import { save } from './model'

export const catalogRevisionKey = 'mfsela-catalog-revision'
const catalogMutations = new Set(['admin/product','admin/stock','admin/reply','admin/settings','checkout/simulate'])

export async function api<T>(path:string,body?:unknown):Promise<T> {
  const binary=body instanceof Blob
  const response=await fetch('/api/'+path,body===undefined
    ? {cache:'no-store'}
    : {method:'POST',headers:{'Content-Type':binary?body.type:'application/json'},body:binary?body:JSON.stringify(body)})
  const json=await response.json().catch(()=>null)
  if(!response.ok) throw new Error(json?.message ?? 'Layanan toko sedang tidak tersedia.')
  if(body!==undefined && catalogMutations.has(path)) save(catalogRevisionKey,[Date.now(),Math.random()])
  return json as T
}
