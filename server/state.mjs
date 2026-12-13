import initialProducts from '../data/Produk.json' with { type: 'json' };

const imageNames = ['Senja','Embun','Laras','Rimba','Pendar','Sora','Discovery-Set','Senja-Hero','Jawa','Kayu','Segar','Floral','Rempah','Melati'];
const asset = id => '/Aset/' + String(id).padStart(2,'0') + '-' + imageNames[id] + '.png';
const inventory = [[42,24],[18,18],[37,24],[14,24],[55,24],[21,0],[30]];
export const families = ['Kayu','Segar','Floral','Rempah','Sampel'];
export const pathSlug = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

export function freshState() {
  return {
    products: initialProducts.map(({sizes,prices,...p})=>({
      ...p, slug:pathSlug(p.name), category:p.i===6?'Sampel':'Eau de Parfum',
      description:'', status:'active',
      images:(p.i===0?[0,13,7]:[p.i]).map(asset),
      variants:sizes.map((size,index)=>({
        size, price:prices[index], stock:inventory[p.i][index],
        sku:p.i===6?'DS-03':p.name.slice(0,3).toUpperCase()+'-'+size.split(' ')[0],
      })),
    })),
    orders:[], adjustments:[], replies:{}, admin:null, sessions:[], attempts:[],
    promo:{code:'SELA10', kind:'percentage', discount:10, minimum:0, begins:'', ends:'', quota:0, active:true},
    settings:{name:'MFSÉLA', email:'', hours:'Senin–Jumat, 09.00–17.00 WIB', regular:20000, express:40000, free:500000, low:20, announcement:'Gratis ongkir reguler mulai Rp500.000', showAnnouncement:true},
  };
}
export function publicProducts(state) {
  return state.products.filter(p=>p.status==='active').map(({variants,status,...p})=>({
    ...p,
    sizes:variants.map(v=>v.size), prices:variants.map(v=>v.price),
    stock:variants.map(v=>v.stock),
    replies:Object.fromEntries(p.ulasan.flatMap((_,index)=>{
      const reply=state.replies[p.i+':'+index];
      return reply ? [[index,reply.text]] : [];
    })),
  }));
}

export class Rejected extends Error {
  constructor(status,message) { super(message); this.status = status; }
}
export function makeStorage(db) {
  async function read() {
    const query='SELECT body, revision FROM shop_state WHERE id = 1';
    let row=await db.prepare(query).first();
    if(!row) {
      await db.prepare('INSERT OR IGNORE INTO shop_state (id, revision, body) VALUES (1, 0, ?)').bind(JSON.stringify(freshState())).run();
      row=await db.prepare(query).first();
    }
    return { revision:row.revision, data:JSON.parse(row.body) };
  }
  return {
    async get() { return (await read()).data; },
    async change(action) {
      for(let attempt=0;attempt<8;attempt++) {
        const {revision,data}=await read();
        const result=await action(data);
        const body=JSON.stringify(data);
        if(new TextEncoder().encode(body).length>1_500_000) throw new Rejected(507,'Penyimpanan toko mencapai batas kapasitas.');
        const write=await db.prepare('UPDATE shop_state SET revision = revision + 1, body = ? WHERE id = 1 AND revision = ?').bind(body,revision).run();
        if(write.meta.changes===1) return result;
      }
      throw new Rejected(409,'Data sedang berubah. Coba lagi.');
    },
  };
}
