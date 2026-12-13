import { Rejected, families, pathSlug } from './state.mjs';

export function check(valid,message,status=422) {
  if(!valid) throw new Rejected(status,message);
}
export function text(value,max=100) { return typeof value==='string'?value.trim().slice(0,max):''; }
export function integer(value,min,max) { return Number.isSafeInteger(value)&&value>=min&&value<=max; }
export const email = value => /^\S+@[^\s@]+\.[^\s@]+$/.test(value);
export function productData(input, state, current) {
  const name=text(input.name,80), family=text(input.family,30);
  const category=text(input.category,30);
  check(name && families.includes(family) && ['Eau de Parfum','Sampel'].includes(category),'Lengkapi nama, kategori, dan keluarga aroma.');
  check(['draft','active','inactive'].includes(input.status),'Status produk tidak valid.');
  check(Array.isArray(input.variants)&&input.variants.length>=1&&input.variants.length<=12,'Produk perlu memiliki 1–12 varian.');
  check(!current || input.variants.length>=current.variants.length,'Varian tersimpan tidak dapat dihapus. Atur stok menjadi nol.');
  const variants=input.variants.map((v,index)=>{
    const size=text(v.size,24),sku=text(v.sku,40).toUpperCase();
    check(size&&sku&&integer(v.price,1,100_000_000)&&integer(v.stock,0,999_999),'Lengkapi ukuran, SKU, harga, dan stok setiap varian.');
    check(!current?.variants[index] || current.variants[index].size===size,'Ukuran varian tersimpan tidak dapat diganti. Buat varian baru dan nolkan stok varian lama.');
    check(!state.products.some(p=>p.i!==current?.i && p.variants.some(row=>row.sku===sku)),'SKU '+sku+' sudah digunakan.');
    const saved=current?.variants[index], previous=input.originalStocks?.[index];
    if(saved && previous!==undefined && v.stock!==previous) {
      check(saved.stock===previous,'Stok berubah sejak form dibuka. Muat ulang sebelum mengubah stok.',409);
    }
    return {size,sku,price:v.price,stock:saved && (previous===undefined||v.stock===previous)?saved.stock:v.stock};
  });
  check(new Set(variants.map(v=>v.sku)).size===variants.length,'SKU setiap varian harus berbeda.');
  check(new Set(variants.map(v=>v.size.toLowerCase())).size===variants.length,'Ukuran setiap varian harus berbeda.');
  const vettedImages=Array.isArray(input.images)?input.images.filter(path=>typeof path==='string'&&(/^\/media\/[a-f0-9-]+\.(webp|png|jpg)$/.test(path) || current?.images.includes(path))):[];
  check(vettedImages.length<=6,'Maksimal enam foto per produk.');
  check(input.status!=='active'||vettedImages.length,'Tambahkan foto sebelum produk ditayangkan.');
  const profile=Object.fromEntries(['a','b','c','mood','time','hours','power'].map(key=>[key,text(input[key],100)]));
  const base=pathSlug(name)||'produk';
  let slug=current?.slug || base;
  for(let suffix=2;!current&&state.products.some(p=>p.slug===slug);suffix++) slug=base+'-'+suffix;
  return {...(current??{i:Math.max(-1,...state.products.map(p=>p.i))+1,art:11,counts:[0,0,0,0,0],ulasan:[]}),
    ...profile, name, slug, family, category, description:text(input.description,1000),
    notes:[profile.b,profile.c].filter(Boolean).join(' · '), images:vettedImages, status:input.status, variants,
  };
}
export function quote(state, input, now) {
  check(Array.isArray(input.items)&&input.items.length>=1&&input.items.length<=30,'Keranjang kosong atau melebihi batas.');
  const unique=new Set();
  const items=input.items.map(row=>{
    check(integer(row.id,0,1e7)&&integer(row.size,0,11)&&integer(row.qty,1,999),'Jumlah atau varian pesanan tidak valid.');
    const key=row.id+':'+row.size;
    check(!unique.has(key),'Varian ganda dalam pesanan.');
    unique.add(key);
    const p=state.products.find(p=>p.i===row.id&&p.status==='active');
    const v=p?.variants[row.size];
    check(v && v.stock>=row.qty,'Stok '+(p?.name??'produk')+' berubah. Perbarui keranjang.',409);
    return {id:row.id,size:row.size,qty:row.qty,name:p.name,label:v.size,price:v.price,image:p.images[0]};
  });
  const subtotal=items.reduce((sum,row)=>sum+row.qty*row.price,0);
  const promo=state.promo;
  const code=text(input.promo,40).toUpperCase();
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
  const used=state.orders.filter(order=>order.payment==='settled' && order.promo===promo.code).length;
  if(code) check(promo.active&&code===promo.code&&subtotal>=promo.minimum&&(!promo.begins||date>=promo.begins)&&(!promo.ends||date<=promo.ends)&&(!promo.quota||used<promo.quota),'Kode promo tidak valid.');
  const discount=code?Math.min(subtotal,promo.kind==='percentage'?Math.round(subtotal*promo.discount/100):promo.discount):0;
  const service=input.service==='express'?'express':'regular';
  const delivery=service==='express'?state.settings.express:subtotal>=state.settings.free?0:state.settings.regular;
  return {items,subtotal,discount,delivery,total:subtotal-discount+delivery,service,promo:code};
}
export function recipientData(input) {
  const target={email:text(input?.email,150).toLowerCase(),name:text(input?.name,120),phone:text(input?.phone,25),address:text(input?.address,300),city:text(input?.city,80),postal:text(input?.postal,12)};
  check(email(target.email)&&target.name&&target.address&&target.city&&/^\d{5}$/.test(target.postal)&&/^\+?[0-9](?:[ .-]?[0-9]){7,14}$/.test(target.phone),'Periksa kembali data penerima.');
  return target;
}
