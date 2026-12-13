import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = process.env.MFSELA_URL || 'http://localhost:3000'
const target = process.env.MFSELA_CAPTURES || '../captures'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']})
const fixture = [{id:0,size:0,qty:1},{id:1,size:0,qty:1}]
const entries = [
  ['Beranda','/'],['Katalog','/koleksi'],['Senja dan ulasan','/produk/senja'],['Discovery Set','/produk/discovery-set'],
  ['Panduan Aroma','/panduan-aroma'],['Cerita Kami','/cerita-kami'],['Pencarian','/koleksi'],['Wishlist','/wishlist'],
  ['Panel keranjang','/produk/senja'],['Keranjang','/keranjang'],['Pengiriman dan promo','/checkout'],
  ['Konfirmasi','/checkout'],['Akun','/akun'],['Kontak','/kontak'],['Bantuan','/bantuan'],
  ['Privasi','/privasi'],['Wishlist kosong','/wishlist'],['Keranjang kosong','/keranjang'],
  ['Tanpa hasil','/koleksi'],['Memuat','/koleksi'],['Gagal memuat','/koleksi'],['Stok habis','/produk/sora?ukuran=10ml'],
  ['Halaman hilang','/halaman-hilang'],['Pembayaran QRIS','/checkout']
]
const fields = {
  Email:'ayu@example.com','Nama penerima':'Ayu Lestari','Nomor HP':'081200000000',
  'Alamat lengkap':'Jl. Melati No. 12',Kota:'Sleman','Kode pos':'55581'
}
async function goto(page,path,ready) {
  await page.goto(base+path)
  if (ready) await page.getByRole('heading',{name:ready,exact:true}).first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
}
async function fillOrder(page) {
  for (const [label,value] of Object.entries(fields)) await page.getByLabel(label,{exact:true}).fill(value)
}
async function expectText(locator,text) {
  await locator.filter({hasText:text}).waitFor()
  assert.equal(await locator.textContent(),text)
}
async function noOverflow(page) {
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'Overflow: '+page.url())
}
async function captures() {
  for(const [mode,width] of [['Desktop',1280],['Mobile',390]]) {
    const out = target+'/'+mode
    await mkdir(out,{recursive:true})
    const ctx=await browser.newContext({viewport:{width,height:860},reducedMotion:'reduce'})
    await ctx.addInitScript(fixture=>{
      const read=localStorage.getItem('qa-mode')
      localStorage.setItem('mfsela-wishlist', JSON.stringify(read==='17'?[]:[0,1,2]))
      localStorage.setItem('mfsela-cart', JSON.stringify(read==='18'?[]:fixture))
    },fixture)
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    for(let i=0;i<entries.length;i++) {
      const [name,path]=entries[i]
      const id=String(i+1).padStart(2,'0')
      if(i===0) await goto(page,path,'Senja di Jawa')
      else {
        await page.evaluate(id=>localStorage.setItem('qa-mode',id),id)
        if(i===19) await page.route('**/api/catalog',()=>{})
        if(i===20) await page.route('**/api/catalog',r=>r.abort())
        await goto(page,path,i===19?'Memuat koleksi...':i===20?'Koleksi gagal dimuat':undefined)
      }
      if([1,6,18].includes(i)) await page.getByRole('heading',{name:'Koleksi Parfum',exact:true}).waitFor()
      if(i===2 || i===8) await page.getByRole('heading',{name:'Senja',level:1}).waitFor()
      if(i===3) await page.getByRole('heading',{name:'Discovery Set',level:1}).waitFor()
      if(i===7) await page.getByRole('heading',{name:'Wishlist',level:1}).waitFor()
      if(i===9) await page.getByRole('heading',{name:'Keranjang',exact:true}).waitFor()
      if(i===16) await page.getByRole('heading',{name:'Wishlist masih kosong'}).waitFor()
      if(i===17) await page.getByRole('heading',{name:'Keranjang masih kosong'}).waitFor()
      if(i===21) await page.getByText('Stok 10 ml habis').waitFor()
      if(i===6 || i===18) {
        await page.getByRole('button',{name:'Cari',exact:true}).click()
        await page.getByRole('searchbox').fill(i===6?'melati':'xyz')
      }
      if(i===8) await page.getByRole('button',{name:'Keranjang, 2 barang'}).click()
      if([10,11,23].includes(i)) {
        await fillOrder(page)
        await page.getByLabel('Kode promo').fill('SELA10')
        await page.getByRole('button',{name:'Terapkan'}).click()
        await expectText(page.locator('.order-summary .total span').last(),'Rp711.000')
      }
      if(i===11 || i===23) {
        await page.getByRole('button',{name:'Buat pesanan →'}).click()
        await page.getByRole('heading',{name:'Pembayaran QRIS'}).waitFor()
      }
      if(i===11) {
        await page.getByRole('button',{name:'Cek status pembayaran'}).click()
        await page.getByRole('heading',{name:'Pesanan berhasil dibuat'}).waitFor()
      }
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,image=>image.decode()))})
      await noOverflow(page)
      await page.screenshot({path:out+'/'+id+'-'+name+'.png',fullPage:![6,8,18].includes(i),animations:'disabled'})
      if(i===19 || i===20) await page.unroute('**/api/catalog')
      console.log(mode,id,name)
    }
    assert.deepEqual(errors,[])
    await ctx.close()
  }
}
async function interactions() {
  const ctx=await browser.newContext({viewport:{width:1280,height:860},reducedMotion:'no-preference'})
  await ctx.addInitScript(()=>{
    window.mfselaLayoutShift = 0
    new PerformanceObserver(list=>{
      for(const entry of list.getEntries()) if(!entry.hadRecentInput) window.mfselaLayoutShift += entry.value
    }).observe({type:'layout-shift',buffered:true})
  })
  const page=await ctx.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await goto(page,'/','Senja di Jawa')
  assert.equal(await page.evaluate(()=>localStorage.getItem('mfsela-cart')),'[]')
  assert.equal(await page.evaluate(()=>localStorage.getItem('mfsela-wishlist')),'[]')
  await page.mouse.move(960,270)
  await page.mouse.down()
  await page.mouse.move(730,270,{steps:8})
  await page.mouse.up()
  await page.getByRole('heading',{name:'Discovery Set',level:1}).waitFor()
  await page.mouse.move(730,270)
  await page.mouse.down()
  await page.mouse.move(960,270,{steps:8})
  await page.mouse.up()
  await page.getByRole('heading',{name:'Senja di Jawa',level:1}).waitFor()
  await page.getByRole('button',{name:'Slide berikutnya'}).click()
  await page.getByRole('heading',{name:'Discovery Set',level:1}).waitFor()
  await page.getByRole('button',{name:'Slide berikutnya'}).click()
  await page.getByRole('heading',{name:'Embun',level:1}).waitFor()
  await page.getByRole('button',{name:'Slide berikutnya'}).click()
  const stop=await page.locator('.best').evaluate(el=>el.offsetTop-innerHeight*.55)
  async function pixels() {
    await page.waitForTimeout(85)
    return page.locator('canvas').evaluate(canvas=>Array.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data).reduce((sum,part)=>sum+part,0))
  }
  await page.evaluate(stop=>scrollTo(0,stop),stop)
  const forward=await pixels()
  assert(forward>0,'Semprotan terlihat selama progres')
  await page.evaluate(()=>scrollTo(0,1900))
  await page.waitForFunction(()=>document.querySelector('.navbar').getBoundingClientRect().bottom<=0.5)
  assert.equal((await page.getByRole('button',{name:'Cari',exact:true}).locator('svg').boundingBox()).width,19)
  await page.evaluate(stop=>scrollTo(0,stop),stop)
  await page.waitForFunction(()=>Math.abs(document.querySelector('.navbar').getBoundingClientRect().top)<0.5)
  assert.equal(await pixels(),forward)
  await page.getByRole('button',{name:'Cari',exact:true}).focus()
  await page.keyboard.press('Enter')
  assert.equal(await page.getByRole('searchbox').evaluate(el=>el===document.activeElement),true)
  const desktopSearch = await page.locator('.search .dialog-body').boundingBox()
  assert.equal(desktopSearch.y,0)
  assert.equal(desktopSearch.height,860)
  assert.equal(await pixels(),0)
  assert.equal(await page.getByRole('button',{name:'Coba',exact:true}).count(),0)
  await page.getByRole('button',{name:'Melati',exact:true}).click()
  assert.equal(await page.getByRole('searchbox').inputValue(),'Melati')
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('button',{name:'Cari',exact:true}).evaluate(el=>el===document.activeElement),true)
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await page.locator('canvas').isVisible(),false)
  for(const width of [360,390,768,1440]) {
    await page.setViewportSize({width,height:860})
    for(const [path,title] of [['/','Senja di Jawa'],['/koleksi','Koleksi Parfum'],['/produk/senja','Senja'],['/panduan-aroma','Panduan Aroma'],['/checkout','Keranjang masih kosong']]) {
      await goto(page,path,title)
      await page.evaluate(async()=>{await Promise.all(Array.from(document.images,image=>image.decode()));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))})
      await noOverflow(page)
      assert(await page.evaluate(()=>window.mfselaLayoutShift)<0.02, 'Pergeseran tata letak: '+page.url())
      if(path==='/') {
        const navbar=page.locator('.navbar')
        assert((await navbar.boundingBox()).y>0)
        await page.evaluate(()=>scrollTo(0,700))
        await page.waitForFunction(()=>document.querySelector('.navbar').getBoundingClientRect().bottom<=0.5)
        await page.evaluate(()=>scrollTo(0,600))
        await page.waitForFunction(()=>Math.abs(document.querySelector('.navbar').getBoundingClientRect().top)<0.5)
        const announcement=await page.locator('.announcement').boundingBox()
        assert(announcement.y+announcement.height<=0)
        const search=page.getByRole('button',{name:'Cari',exact:true})
        assert.equal((await search.locator('svg').boundingBox()).width,width<=600?18:19)
        await search.click()
        await page.getByRole('searchbox').waitFor()
        await page.keyboard.press('Escape')
      }
      if(path==='/produk/senja') {
        await page.locator('.detail-rating').click()
        await page.waitForFunction(()=>location.hash==='#ulasan')
        const reviews=await page.locator('#ulasan').boundingBox()
        assert(reviews.y>=(await page.locator('.navbar').boundingBox()).height)
      }
    }
    if(width===360) {
      await page.getByRole('button',{name:'Buka menu'}).click()
      await page.getByRole('dialog').getByRole('link',{name:'Panduan Aroma'}).click()
      await page.getByRole('heading',{name:'Panduan Aroma'}).waitFor()
    }
  }
  await page.getByRole('link',{name:'Panduan Aroma',exact:true}).first().click()
  await page.getByRole('link',{name:'Kayu →',exact:true}).click()
  await page.getByRole('heading',{name:'Koleksi Parfum'}).waitFor()
  assert.equal(await page.locator('.card').count(),2)
  await page.getByRole('button',{name:'Semua',exact:true}).click()
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===7)
  await page.getByLabel('Urutan katalog').selectOption('Harga terendah')
  await expectText(page.locator('.card h3').first(),'Discovery Set')
  await page.getByRole('button',{name:'Cari',exact:true}).click()
  for(const term of ['Senja','Melati','Hangat']) {
    await page.getByRole('searchbox').fill(term)
    assert(await page.getByRole('dialog').getByRole('link',{name:/Senja/}).count())
  }
  await page.getByRole('searchbox').fill('xyz')
  await page.getByRole('heading',{name:'Aroma belum ditemukan'}).waitFor()
  await page.keyboard.press('Escape')
  await goto(page,'/produk/senja','Senja')
  await page.getByRole('button',{name:'Foto 2 Senja'}).click()
  assert.match(await page.locator('.detail-photo img').getAttribute('src'),/00-Senja/)
  await page.getByRole('button',{name:'10 ml',exact:true}).click()
  await expectText(page.locator('.price'),'Rp129.000')
  await page.getByRole('button',{name:/4 bintang, 300/}).click()
  assert.equal(await page.locator('.review').count(),1)
  await page.getByRole('button',{name:/4 bintang, 300/}).click()
  await page.getByLabel('Urutan ulasan').selectOption('Rating tertinggi')
  await expectText(page.locator('.review strong').first(),'Nia')
  await page.getByRole('button',{name:'Simpan Senja ke Wishlist'}).click()
  await page.getByRole('button',{name:'50 ml',exact:true}).click()
  await page.locator('.add-detail').click()
  await page.getByRole('button',{name:'Tambah Senja 50 ml'}).click()
  await expectText(page.locator('.drawer .total span').last(),'Rp790.000')
  await page.getByRole('button',{name:'Kurangi Senja 50 ml'}).click()
  await expectText(page.locator('.drawer .total span').last(),'Rp395.000')
  await page.getByRole('button',{name:'Hapus Senja 50 ml'}).click()
  await page.getByRole('button',{name:'Batal',exact:true}).click()
  assert.equal(await page.locator('.drawer .cart-row').count(),1)
  await page.getByRole('button',{name:'Hapus Senja 50 ml'}).click()
  await page.getByRole('dialog',{name:'Hapus dari keranjang'}).getByRole('button',{name:'Hapus',exact:true}).click()
  assert.equal(await page.locator('.drawer .cart-row').count(),0)
  await page.keyboard.press('Escape')
  await page.locator('.add-detail').click()
  await page.keyboard.press('Escape')
  await goto(page,'/produk/sora?ukuran=10ml','Sora')
  assert.equal(await page.locator('.add-detail').isDisabled(),true)
  await goto(page,'/produk/embun','Embun')
  await page.locator('.add-detail').click()
  await page.getByRole('link',{name:'Lihat keranjang',exact:true}).click()
  await page.getByRole('link',{name:'Lanjut ke checkout →'}).click()
  await page.getByRole('button',{name:'Buat pesanan →'}).click()
  assert.match(page.url(),/checkout/)
  await fillOrder(page)
  await page.getByLabel('Nomor HP').fill('abc')
  assert.equal(await page.locator('form').evaluate(form=>form.checkValidity()),false)
  await fillOrder(page)
  assert.equal(await page.locator('form').evaluate(form=>form.checkValidity()),true)
  await page.getByLabel('Kode promo').fill('SALAH')
  await page.getByRole('button',{name:'Terapkan'}).click()
  await expectText(page.locator('.promo-result'),'Kode promo tidak valid')
  await page.getByLabel('Kode promo').fill('SELA10')
  await page.getByRole('button',{name:'Terapkan'}).click()
  await expectText(page.locator('.order-summary .total span').last(),'Rp711.000')
  await page.getByLabel('Pengiriman',{exact:true}).selectOption('express')
  await expectText(page.locator('.order-summary .total span').last(),'Rp751.000')
  await page.getByLabel('Pengiriman',{exact:true}).selectOption('regular')
  for(const width of [360,768,1440]) {
    await page.setViewportSize({width,height:860})
    await noOverflow(page)
  }
  await page.getByRole('button',{name:'Buat pesanan →'}).click()
  await page.getByRole('heading',{name:'Pembayaran QRIS'}).waitFor()
  await expectText(page.locator('.payment-amount strong'),'Rp711.000')
  await page.getByText('Menunggu pembayaran',{exact:true}).waitFor()
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mfsela-cart')).length),2)
  await page.reload()
  await page.getByRole('heading',{name:'Pembayaran QRIS'}).waitFor()
  await expectText(page.locator('.payment-amount strong'),'Rp711.000')
  await page.locator('.payment-qr').evaluate(img=>img.decode())
  for(const width of [360,390,768,1280]) {
    await page.setViewportSize({width,height:860})
    await noOverflow(page)
  }
  const paymentRequests=[]
  const recordPaymentRequest=request=>paymentRequests.push(request)
  page.on('request',recordPaymentRequest)
  await page.getByRole('button',{name:'Cek status pembayaran'}).click()
  await page.getByRole('heading',{name:'Pesanan berhasil dibuat'}).waitFor()
  await page.getByText('Lunas (simulasi) · Rp711.000',{exact:true}).waitFor()
  page.off('request',recordPaymentRequest)
  assert.deepEqual(paymentRequests.filter(request=>request.method()==='POST').map(request=>new URL(request.url()).pathname),['/api/checkout/simulate'])
  assert(paymentRequests.every(request=>new URL(request.url()).origin===new URL(base).origin))
  assert.equal(await page.evaluate(()=>localStorage.getItem('mfsela-cart')),'[]')
  assert.equal(await page.evaluate(()=>localStorage.getItem('mfsela-wishlist')),'[0]')
  await goto(page,'/pembayaran','Keranjang masih kosong')
  assert.equal(new URL(page.url()).pathname,'/checkout')
  await page.route('**/api/catalog',r=>r.abort())
  await goto(page,'/koleksi','Koleksi gagal dimuat')
  await page.unroute('**/api/catalog')
  await page.getByRole('button',{name:'Coba lagi →'}).click()
  await page.getByRole('heading',{name:'Koleksi Parfum'}).waitFor()
  assert.deepEqual(errors,[])
  await ctx.close()
  console.log('Interaksi dan responsivitas lulus.')
}
async function heroAutoplayWithMouse() {
  const page = await browser.newPage({viewport:{width:1280,height:860},reducedMotion:'no-preference'})
  try {
    await page.clock.install()
    await goto(page,'/','Senja di Jawa')
    const media = page.locator('.hero-media')
    const active = media.locator('img.active')
    await media.hover()
    assert.equal(await media.evaluate(el=>el.matches(':hover')),true)
    assert.match(await active.getAttribute('src'),/07-Senja-Hero/)
    await page.clock.fastForward(5100)
    await page.getByRole('heading',{name:'Discovery Set',level:1}).waitFor()
    assert.match(await active.getAttribute('src'),/06-Discovery-Set/)
    await page.clock.fastForward(5100)
    await page.getByRole('heading',{name:'Embun',level:1}).waitFor()
    assert.match(await active.getAttribute('src'),/01-Embun/)
    assert.equal(await media.evaluate(el=>el.matches(':hover')),true)
    console.log('Gambar jumbotron tetap berganti otomatis saat kursor berada di atasnya.')
  } finally { await page.close() }
}
async function footerScroll() {
  for(const [width,height] of [[1280,860],[390,844]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===390,reducedMotion:'no-preference'})
    try {
      for(const path of ['/','/koleksi']) {
        await goto(page,path,path==='/'?'Senja di Jawa':'Koleksi Parfum')
        const backHome=page.getByRole('link',{name:'Kembali ke beranda ↑'})
        await backHome.scrollIntoViewIfNeeded()
        const initial=await page.evaluate(()=>scrollY)
        assert(initial>0)
        if(width===390) await backHome.tap()
        else await backHome.click()
        await page.waitForURL(base+'/')
        await page.waitForFunction(start=>scrollY>0 && scrollY<start-10,initial)
        await page.waitForFunction(()=>scrollY===0)
      }
      await page.emulateMedia({reducedMotion:'reduce'})
      const backHome=page.getByRole('link',{name:'Kembali ke beranda ↑'})
      await backHome.scrollIntoViewIfNeeded()
      await page.evaluate(()=>{
        const scroll=window.scrollTo.bind(window)
        window.scrollTo=(...args)=>{
          scroll(...args)
          if(typeof args[0]==='object') window.footerScrollResult={behavior:args[0].behavior,y:window.scrollY}
        }
      })
      await backHome.click()
      await page.waitForFunction(()=>window.footerScrollResult!==undefined)
      assert.deepEqual(await page.evaluate(()=>window.footerScrollResult),{behavior:'auto',y:0})
    } finally { await page.close() }
  }
  console.log('Gulir halus ke beranda dari beberapa halaman dan preferensi reduced motion lulus.')
}
async function heroAutoplay() {
  const ctx = await browser.newContext({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'no-preference'
  })
  try {
    const page = await ctx.newPage()
    await page.clock.install()
    await goto(page,'/','Senja di Jawa')
    const hero = page.getByRole('region',{name:'Koleksi pilihan'})
    const heading = hero.getByRole('heading')
    await page.clock.fastForward(5100)
    await expectText(heading,'DiscoverySet')
    const pause = hero.getByRole('button',{name:'Jeda putar otomatis'})
    await pause.tap()
    assert.equal(await pause.getAttribute('aria-pressed'),'true')
    await page.clock.fastForward(5100)
    await expectText(heading,'DiscoverySet')
    await pause.tap()
    await page.clock.fastForward(5100)
    await expectText(heading,'Embun')
    await page.clock.fastForward(5100)
    await expectText(heading,'Senjadi Jawa')
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.clock.fastForward(5100)
    await expectText(heading,'Senjadi Jawa')
    console.log('Putar otomatis, jeda, lanjutkan, dan reduced motion jumbotron lulus.')
  } finally { await ctx.close() }
}
async function mobileInteractions() {
  const ctx = await browser.newContext({
    viewport: {width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'
  })
  try {
    const page = await ctx.newPage()
    await goto(page,'/','Senja di Jawa')
    const touch = await ctx.newCDPSession(page)
    async function swipe(startX,startY,endX,endY) {
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:startX,y:startY}]})
      for(let step=1;step<=6;step++) {
        const x=startX+(endX-startX)*step/6
        const y=startY+(endY-startY)*step/6
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]})
      }
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    const cta = await page.getByRole('link',{name:'Jelajahi Senja →'}).boundingBox()
    assert(cta)
    await swipe(cta.x+100,cta.y+20,cta.x+12,cta.y+20)
    await page.getByRole('heading',{name:'Discovery Set',level:1}).waitFor()
    assert.equal(new URL(page.url()).pathname,'/')
    await swipe(95,225,285,225)
    await page.getByRole('heading',{name:'Senja di Jawa',level:1}).waitFor()
    await swipe(175,485,175,205)
    await page.waitForFunction(()=>scrollY>80 && document.querySelector('.navbar').getBoundingClientRect().bottom<=0.5)
    await swipe(175,205,175,345)
    await page.waitForFunction(()=>document.querySelector('.navbar').getBoundingClientRect().top>=-0.5)
    await page.getByRole('heading',{name:'Senja di Jawa',level:1}).waitFor()
    await touch.detach()
    await goto(page,'/koleksi','Koleksi Parfum')
    await page.getByRole('button',{name:'Cari',exact:true}).tap()
    const search = page.getByRole('dialog',{name:'Cari di MFSÉLA'})
    const searchbox = search.getByRole('searchbox')
    const panel=search.locator('.dialog-body')
    assert.equal((await panel.boundingBox()).height,844)
    await page.setViewportSize({width:390,height:420})
    await page.waitForFunction(()=>document.querySelector('.search .dialog-body')?.clientHeight===420)
    const shortPanel=await panel.boundingBox()
    assert.equal(shortPanel.y,0)
    assert.equal(shortPanel.height,420)
    assert(await panel.evaluate(el=>{
      el.scrollTop=el.scrollHeight
      return el.scrollTop
    })>0)
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(()=>document.querySelector('.search .dialog-body')?.clientHeight===844)
    await panel.evaluate(el=>{el.scrollTop=0})
    assert.equal(await search.getByRole('button',{name:'Coba',exact:true}).count(),0)
    await search.getByRole('heading',{name:'Rekomendasi'}).waitFor()
    assert.deepEqual(await search.locator('.search-result div').evaluateAll(rows=>rows.map(row=>row.firstChild.textContent)),['Senja','Embun','Laras'])
    for(const [keyword,expected] of Object.entries({Melati:1,Segar:2,Kayu:3,Vanila:2})) {
      const suggestion = search.getByRole('button',{name:keyword,exact:true})
      await suggestion.tap()
      assert.equal(await searchbox.inputValue(),keyword)
      assert.equal(await suggestion.getAttribute('aria-pressed'),'true')
      assert.equal(await search.locator('.search-result').count(),expected)
      assert.equal(await search.getByRole('heading',{name:'Rekomendasi'}).count(),0)
    }
    await searchbox.fill('xyz')
    await search.getByRole('heading',{name:'Aroma belum ditemukan'}).waitFor()
    await searchbox.fill('')
    await search.getByRole('heading',{name:'Rekomendasi'}).waitFor()
    await search.getByRole('link',{name:/Senja/}).tap()
    await page.getByRole('heading',{name:'Senja',exact:true,level:1}).waitFor()
    assert.equal(await page.locator('.review').count(),3)
    assert.equal(await page.locator('.review button').count(),0)
    await goto(page,'/koleksi','Koleksi Parfum')
    const toast = page.getByRole('status').and(page.locator('.toast'))
    await page.getByRole('button',{name:'Simpan Senja ke Wishlist'}).tap()
    await expectText(toast,'Senja ditambahkan ke Wishlist')
    const bounds = await toast.boundingBox()
    assert(bounds && bounds.x >= 0 && bounds.x+bounds.width <= 390 && bounds.y+bounds.height <= 844)
    await page.getByRole('link',{name:'Wishlist, 1 pilihan'}).tap()
    await page.getByRole('button',{name:'Hapus Senja dari Wishlist'}).tap()
    await expectText(toast,'Senja dihapus dari Wishlist')
    await page.getByRole('heading',{name:'Wishlist masih kosong'}).waitFor()
    await page.locator('.toast.visible').waitFor({state:'detached',timeout:4000})
    await goto(page,'/produk/embun','Embun')
    await page.getByRole('button',{name:'Simpan Embun ke Wishlist'}).tap()
    await expectText(toast,'Embun ditambahkan ke Wishlist')
    await page.reload()
    await page.getByRole('button',{name:'Hapus Embun dari Wishlist'}).waitFor()
    console.log('Swipe jumbotron, scroll vertikal, pencarian, ulasan, dan Wishlist mobile lulus.')
  } finally { await ctx.close() }
}
try {
  if(!process.argv.includes('--interactions-only')) await captures()
  if(!process.argv.includes('--captures-only')) {
    await interactions()
    await heroAutoplayWithMouse()
    await footerScroll()
    await heroAutoplay()
    await mobileInteractions()
  }
} finally { await browser.close() }
