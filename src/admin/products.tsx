import { useState, type ChangeEvent, type FormEvent } from 'react'
import { MoreHorizontal, Pencil, X } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { families, money } from '../model'
import { Field, Notice, Pill, Section, Select, Title, useAction, asError } from './components'
import type { AdminProduct, Data, ProductStatus, Variant } from './types'

const blankVariant:Variant={size:'',sku:'',price:0,stock:0}
const familyOptions=families.slice(1)
const statuses=['Semua status','Aktif','Stok menipis','Habis','Draf','Nonaktif']
const variantStatus=(product:AdminProduct,variant:Variant,low:number):string=>
  product.status==='draft'?'Draf':product.status==='inactive'?'Nonaktif':variant.stock===0?'Habis':variant.stock<=low?'Stok menipis':'Aktif'
const statusTone=(value:string)=>value==='Aktif'?'green':value==='Stok menipis'||value==='Habis'?'amber':'neutral'
const productRoute=(id:number)=>'/admin/produk/'+id
const replenishment=(data:Data)=>data.products.filter(p=>p.status==='active').flatMap(p=>
  p.variants.filter(v=>v.stock<=data.settings.low).map(v=>({p,v})))

export function Products({data,reload}:{data:Data;reload:()=>Promise<void>}) {
  const [query,setQuery]=useState('')
  const [status,setStatus]=useState(statuses[0])
  const action=useAction()
  const term=query.trim().toLocaleLowerCase('id')
  const rows=data.products.flatMap(product=>{
    const variants=product.variants.filter(variant=>product.name.toLocaleLowerCase('id').includes(term)||variant.sku.toLowerCase().includes(term))
    const filtered=variants.filter(variant=>status===statuses[0]||variantStatus(product,variant,data.settings.low)===status)
    return filtered.length?[{product,variant:filtered[0]}]:[]
  })
  return <>
    <Title actions={<Link to="/admin/produk/tambah" className="ad-primary">+ Tambah produk</Link>}>Produk</Title>
    <div className="ad-filters"><input aria-label="Cari nama atau SKU" placeholder="Cari nama atau SKU..." type="search" value={query} onChange={e=>setQuery(e.target.value)}/><Select label="Status produk" options={statuses} value={status} onChange={setStatus}/></div>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <table className="ad-table ad-products"><thead><tr>{['Produk','SKU','Ukuran','Harga','Stok','Status','Aksi'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map(({product,variant})=>{
        const label=variantStatus(product,variant,data.settings.low)
        return <tr key={product.i}>
          <td className="ad-product-cell">{product.images[0]&&<img src={product.images[0]} alt=""/>}<span>{product.name}</span></td>
          <td>{variant.sku}</td><td>{variant.size}</td><td>{money(variant.price)}</td><td>{variant.stock} unit</td>
          <td><Pill tone={statusTone(label)}>{label}</Pill></td>
          <td className="ad-row-actions"><div className="ad-row-controls"><Link aria-label={'Edit '+product.name} className="ad-icon" to={productRoute(product.i)}><Pencil size={17}/></Link>
            <details className="ad-menu-pop"><summary aria-label={'Opsi '+product.name} className="ad-icon"><MoreHorizontal size={17}/></summary>
              <div className="ad-popover">{product.variants.map(v=><Link key={v.sku} to={productRoute(product.i)+'/stok?sku='+encodeURIComponent(v.sku)}>Kelola stok {v.size}</Link>)}
                {product.status==='active'&&<button type="button" disabled={action.busy} onClick={()=>void action.run(async()=>{await api('admin/product',{...product,id:product.i,status:'inactive'});await reload()},'Produk dinonaktifkan.')}>Nonaktifkan</button>}
              </div>
            </details>
          </div></td>
        </tr>
      })}</tbody>
    </table>
    {!rows.length&&<p className="ad-empty">Tidak ada produk yang cocok.</p>}
  </>
}
const empty={name:'',category:'Eau de Parfum',description:'',family:'Kayu',images:[] as string[],a:'',b:'',c:'',mood:'',time:'',hours:'',power:'',variants:[{...blankVariant}]}
export function ProductEditor({product,reload}:{product?:AdminProduct;reload:()=>Promise<void>}) {
  const [values,setValues]=useState(()=>product??empty)
  const [uploading,setUploading]=useState(false)
  const [uploadError,setUploadError]=useState('')
  const action=useAction()
  const navigate=useNavigate()
  function field(key:'name'|'category'|'description'|'family'|'a'|'b'|'c',value:string) {
    setValues(previous=>({...previous,[key]:value}))
  }
  function updateVariant(index:number,update:Partial<Variant>) {
    setValues(previous=>({...previous,variants:previous.variants.map((row,i)=>i===index?{...row,...update}:row)}))
  }
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(uploading) return
    const button=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null
    const status:ProductStatus=button?.value==='active'?'active':'draft'
    void action.run(async()=>{
      await api('admin/product',{...values,...(product?{id:product.i,originalStocks:product.variants.map(v=>v.stock)}:{}),status})
      await reload()
      navigate('/admin/produk')
    })
  }
  async function photos(e:ChangeEvent<HTMLInputElement>) {
    const files=Array.from(e.target.files??[])
    e.target.value=''
    if(!files.length) return
    setUploadError('')
    if(files.length+values.images.length>6){setUploadError('Maksimal enam foto per produk.');return}
    if(files.some(file=>file.size>5*1024*1024 || !['image/png','image/jpeg','image/webp'].includes(file.type))){
      setUploadError('Pilih foto JPG, PNG, atau WebP maksimal 5 MB per foto.');return
    }
    setUploading(true)
    try {
      for(const file of files) {
        const {path}=await api<{path:string}>('admin/photo',file)
        setValues(previous=>({...previous,images:[...previous.images,path]}))
      }
    } catch(error) {setUploadError(asError(error))}
    finally {setUploading(false)}
  }
  const first=values.variants[0]
  return <form onSubmit={submit}>
    <Title actions={<><button className="ad-secondary" value="draft" disabled={uploading||action.busy}>Simpan draf</button><button className="ad-primary" value="active" disabled={uploading||action.busy}>{product?.status==='active'?'Simpan perubahan':'Terbitkan produk'}</button></>}>{product?'Edit produk':'Tambah produk'}</Title>
    <Notice kind="error">{action.error}</Notice>
    <div className="ad-columns">
      <Section title="Informasi produk">
        <div className="ad-field-pair"><Field label="Nama produk" required maxLength={80} value={values.name} onChange={e=>field('name',e.target.value)}/><Select label="Kategori" options={['Eau de Parfum','Sampel']} value={values.category} onChange={v=>field('category',v)}/></div>
        <label className="ad-field">Deskripsi<textarea maxLength={1000} rows={2} value={values.description} onChange={e=>field('description',e.target.value)}/></label>
        <h3>Foto produk</h3>
        <label className="ad-upload"><span className="ad-secondary">{uploading?'Mengunggah…':'Pilih file'}</span><input aria-label="Pilih foto produk" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={e=>void photos(e)}/><small>JPG, PNG, atau WebP · Maksimal 5 MB per foto</small></label>
        <Notice kind="error">{uploadError}</Notice>
        <div className="ad-photo-grid">{values.images.map((path,index)=><div key={path}><img src={path} alt={'Foto produk '+(index+1)}/><button className="ad-icon" type="button" aria-label={'Hapus foto '+(index+1)} onClick={()=>setValues(previous=>({...previous,images:previous.images.filter((_,i)=>i!==index)}))}><X size={15}/></button></div>)}</div>
        <h3>Varian</h3>
        <div className="ad-variant-head"><span>Ukuran</span><span>SKU</span><span>Harga</span><span>Stok</span><span/></div>
        {values.variants.map((v,index)=><div className="ad-variant" key={index}>
          <Field label="Ukuran" required placeholder="50 ml" readOnly={Boolean(product?.variants[index])} value={v.size} onChange={e=>updateVariant(index,{size:e.target.value})}/>
          <Field label="SKU" required placeholder="SEN-50" value={v.sku} onChange={e=>updateVariant(index,{sku:e.target.value})}/>
          <Field label="Harga" type="number" required min={1} max={100000000} value={v.price||''} onChange={e=>updateVariant(index,{price:Number(e.target.value)})}/>
          <Field label="Stok" type="number" required min={0} max={999999} value={v.stock} onChange={e=>updateVariant(index,{stock:Number(e.target.value)})}/>
          {!product?.variants[index]&&values.variants.length>1&&<button type="button" className="ad-icon" aria-label={'Hapus varian '+(index+1)} onClick={()=>setValues(previous=>({...previous,variants:previous.variants.filter((_,i)=>i!==index)}))}><X size={16}/></button>}
        </div>)}
        <button className="ad-secondary ad-top-space" type="button" disabled={values.variants.length>=12} onClick={()=>setValues(previous=>({...previous,variants:[...previous.variants,{...blankVariant}]}))}>+ Tambah varian</button>
      </Section>
      <div className="ad-stack">
        <Section title="Pratinjau">{values.images[0]?<img className="ad-product-preview" src={values.images[0]} alt="Pratinjau produk"/>:<div className="ad-product-preview ad-photo-empty">Belum ada foto</div>}
          <h3>{values.name||'Nama produk'}</h3><p>{[values.c,values.b].filter(Boolean).join(' · ')}</p>
          <p>{first?.price?money(first.price):'Harga'}{first?.size&&' · '+first.size}</p>
        </Section>
        <Section title="Profil aroma">
          <Select label="Keluarga aroma" options={familyOptions} value={values.family} onChange={v=>field('family',v)}/>
          <Field label="Pembuka" value={values.a} onChange={e=>field('a',e.target.value)}/><Field label="Inti" value={values.b} onChange={e=>field('b',e.target.value)}/><Field label="Dasar" value={values.c} onChange={e=>field('c',e.target.value)}/>
        </Section>
      </div>
    </div>
  </form>
}

export function Stock({data,reload}:{data:Data;reload:()=>Promise<void>}) {
  const {id}=useParams()
  const [params,setParams]=useSearchParams()
  const sku=params.get('sku')
  const product=data.products.find(p=>p.i===Number(id))
  const variant=product?.variants.find(v=>v.sku===sku)??product?.variants[0]
  const [delta,setDelta]=useState('')
  const [reason,setReason]=useState('Barang masuk')
  const action=useAction()
  if(!product||!variant) return <p className="ad-empty">Varian tidak ditemukan.</p>
  const p=product,v=variant
  function submit(e:FormEvent) {
    e.preventDefault()
    void action.run(async()=>{
      await api('admin/stock',{id:p.i,sku:v.sku,delta:Number(delta),reason})
      setDelta('')
      await reload()
    },'Stok diperbarui.')
  }
  return <form onSubmit={submit}>
    <Title actions={<button className="ad-primary" disabled={action.busy||!Number(delta)}>Simpan perubahan</button>}>Stok produk</Title>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <div className="ad-columns">
      <Section title={product.name}>
        <div className="ad-item-line">{product.images[0]&&<img src={product.images[0]} alt=""/>}<span>{product.category} · {variant.size}</span></div>
        {product.variants.length>1&&<Select label="Varian" value={variant.sku} options={product.variants.map(v=>({value:v.sku,label:v.size}))} onChange={v=>{setDelta('');setParams({sku:v},{replace:true})}}/>}
        <Field label="SKU" value={variant.sku} readOnly/>
        <div className="ad-field-pair"><Field type="number" label="Stok tersedia" value={variant.stock} readOnly/><Field label="Tambahan stok" type="number" value={delta} onChange={e=>setDelta(e.target.value)} required/></div>
        <Select label="Alasan" options={['Barang masuk','Koreksi inventaris','Barang rusak']} value={reason} onChange={setReason}/>
        <div className="ad-kv"><span>Stok setelah perubahan</span><span>{variant.stock+Number(delta)} botol</span></div>
      </Section>
      <Section title="Perlu diisi ulang">
        {replenishment(data).map(({p,v})=><div className="ad-kv" key={v.sku}><Link to={productRoute(p.i)+'/stok?sku='+encodeURIComponent(v.sku)}>{p.name} · {v.size}</Link><Pill tone="amber">{v.stock} botol</Pill></div>)}
        <p className="ad-muted">Batas stok menipis · {data.settings.low} botol</p>
      </Section>
    </div>
  </form>
}
