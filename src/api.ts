export async function api<T>(path:string,body?:unknown):Promise<T> {
  const binary=body instanceof Blob
  const response=await fetch('/api/'+path,body===undefined
    ? {cache:'no-store'}
    : {method:'POST',headers:{'Content-Type':binary?body.type:'application/json'},body:binary?body:JSON.stringify(body)})
  const json=await response.json().catch(()=>null)
  if(!response.ok) throw new Error(json?.message ?? 'Layanan toko sedang tidak tersedia.')
  return json as T
}
