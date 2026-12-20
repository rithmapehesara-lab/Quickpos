import { useEffect, useMemo, useState } from 'react'
import html2pdf from 'html2pdf.js'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { LayoutDashboard, ShoppingCart, Package, Boxes, ReceiptText, ChartNoAxesCombined, Settings, Search, ScanBarcode, Plus, Minus, Trash2, Download, Menu, Bell, ChevronDown, ArrowUpRight, Wallet, ShoppingBag, AlertTriangle, X } from 'lucide-react'

type Product = { id: number; barcode: string; name: string; category: string; price: number; costPrice: number; stock: number; discountType: 'percent' | 'fixed' | 'none'; discountValue: number; discountStart?: string; discountEnd?: string }
type CartItem = { product: Product; qty: number }
const initialProducts: Product[] = [
  { id: 1, barcode: '4791001000012', name: 'Anchor Full Cream Milk Powder 400g', category: 'Dairy', price: 1250, costPrice: 1000, stock: 24, discountType: 'percent', discountValue: 10 },
  { id: 2, barcode: '4791001000029', name: 'Munchee Super Cream Cracker', category: 'Biscuits', price: 180, costPrice: 145, stock: 48, discountType: 'none', discountValue: 0 },
  { id: 3, barcode: '4791001000036', name: 'Lifebuoy Soap 100g', category: 'Personal Care', price: 250, costPrice: 190, stock: 9, discountType: 'fixed', discountValue: 20 },
  { id: 4, barcode: '4791001000043', name: 'Coca-Cola 1L', category: 'Beverages', price: 420, costPrice: 350, stock: 32, discountType: 'none', discountValue: 0 },
  { id: 5, barcode: '4791001000050', name: 'Prima Wheat Flour 1kg', category: 'Grocery', price: 280, costPrice: 230, stock: 17, discountType: 'none', discountValue: 0 },
  { id: 6, barcode: '4791001000067', name: 'Sunlight Dishwash Liquid', category: 'Home Care', price: 560, costPrice: 470, stock: 6, discountType: 'percent', discountValue: 5 },
]
const money = (n: number) => `Rs. ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function App() {
  const [page, setPage] = useState('Dashboard')
  const [products, setProducts] = useState<Product[]>(() => { try { const saved = localStorage.getItem('quickpos-products'); return saved ? JSON.parse(saved) as Product[] : initialProducts } catch { return initialProducts } })
  const [showProductForm, setShowProductForm] = useState(false)
  const [productDraft, setProductDraft] = useState({ barcode: '', name: '', category: 'Grocery', costPrice: '', price: '', stock: '', discountType: 'none' as 'percent' | 'fixed' | 'none', discountValue: '0', discountStart: '', discountEnd: '' })
  const [productError, setProductError] = useState('')
  const [cart, setCart] = useState<CartItem[]>(() => { try { return JSON.parse(localStorage.getItem('quickpos-cart') || '[]') as CartItem[] } catch { return [] } })
  const [search, setSearch] = useState('')
  const [barcode, setBarcode] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [installPrompt, setInstallPrompt] = useState<any>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scannerError, setScannerError] = useState('')
  const [settings, setSettings] = useState(() => { try { return JSON.parse(localStorage.getItem('quickpos-settings') || '{"storeName":"අලුත් කඩේ","contact":"07X XXX XXXX","lowStockThreshold":10}') } catch { return { storeName: 'අලුත් කඩේ', contact: '07X XXX XXXX', lowStockThreshold: 10 } } })
  const [settingsSaved, setSettingsSaved] = useState(false)
  const [sales, setSales] = useState<any[]>(() => { try { return JSON.parse(localStorage.getItem('quickpos-sales') || '[]') } catch { return [] } })
  useEffect(() => {
    const online = () => setIsOnline(true)
    const offline = () => setIsOnline(false)
    const install = (event: Event) => { event.preventDefault(); setInstallPrompt(event) }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('beforeinstallprompt', install)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); window.removeEventListener('beforeinstallprompt', install) }
  }, [])
  useEffect(() => { localStorage.setItem('quickpos-cart', JSON.stringify(cart)) }, [cart])
  useEffect(() => { localStorage.setItem('quickpos-sales', JSON.stringify(sales)) }, [sales])
  useEffect(() => { localStorage.setItem('quickpos-products', JSON.stringify(products)) }, [products])
  useEffect(() => {
    if (!scannerOpen) return
    let reader: Html5Qrcode | null = null
    let cancelled = false
    setScannerError('')
    const startScanner = async () => {
      try {
        reader = new Html5Qrcode('quickpos-camera-reader', {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
          ],
          verbose: false,
        })
        await reader.start(
          { facingMode: 'environment' },
          {
            fps: 15,
            qrbox: (viewWidth, viewHeight) => {
              const width = Math.min(Math.floor(viewWidth * 0.92), 420)
              const height = Math.min(Math.floor(viewHeight * 0.42), 220)
              return { width, height }
            },
            aspectRatio: 1.777,
            disableFlip: true,
          },
          async (decodedText) => {
            if (cancelled) return
            setBarcode(decodedText.trim())
            setScannerOpen(false)
            try { await reader?.stop() } catch { /* camera may already be stopped */ }
            scanCode(decodedText)
          },
          () => {},
        )
        // Ask supported mobile browsers to keep the rear camera focused continuously.
        // Some browsers/devices do not expose focus controls; scanning still works without them.
        try {
          await reader.applyVideoConstraints({
            advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
          })
        } catch {
          // Continuous autofocus is not supported by every camera/browser.
        }
      } catch (error) {
        setScannerError(error instanceof Error ? error.message : 'Could not start camera. Please allow camera access and try again.')
      }
    }
    void startScanner()
    return () => { cancelled = true; if (reader?.isScanning) void reader.stop().catch(() => {}) }
  }, [scannerOpen])
  const [discount, setDiscount] = useState(0)
  const [paid, setPaid] = useState(false)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState<Date | null>(null)
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.qty, 0)
  const productDiscount = (p: Product) => { const now = new Date(); const startOk = !p.discountStart || now >= new Date(`${p.discountStart}T00:00:00`); const endOk = !p.discountEnd || now <= new Date(`${p.discountEnd}T23:59:59`); if (!startOk || !endOk || p.discountType === 'none') return 0; return Math.min(p.price, p.discountType === 'percent' ? p.price * p.discountValue / 100 : p.discountValue) }
  const automaticDiscount = cart.reduce((sum, item) => sum + productDiscount(item.product) * item.qty, 0)
  const totalDiscount = Math.min(subtotal, automaticDiscount + discount)
  const total = Math.max(0, subtotal - totalDiscount)
  const filtered = useMemo(() => products.filter(p => `${p.name} ${p.barcode} ${p.category}`.toLowerCase().includes(search.toLowerCase())), [products, search])
  const add = (product: Product) => { setPaid(false); setCart(old => { const found = old.find(i => i.product.id === product.id); return found ? old.map(i => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i) : [...old, { product, qty: 1 }] }) }
  const changeQty = (id: number, delta: number) => setCart(old => old.map(i => i.product.id === id ? { ...i, qty: Math.max(1, i.qty + delta) } : i))
  const scanCode = (rawCode: string) => { const code = rawCode.trim(); const p = products.find(p => p.barcode === code); if (p) { add(p); setBarcode(''); } else if (code) { setProductDraft({ barcode: code, name: '', category: 'Grocery', costPrice: '', price: '', stock: '', discountType: 'none', discountValue: '0', discountStart: '', discountEnd: '' }); setProductError(''); setShowProductForm(true); } }
  const scan = () => scanCode(barcode)
  const saveSettings = () => { localStorage.setItem('quickpos-settings', JSON.stringify(settings)); setSettingsSaved(true); window.setTimeout(() => setSettingsSaved(false), 2500) }
  const saveProduct = () => { const code = productDraft.barcode.trim(); const name = productDraft.name.trim(); const price = Number(productDraft.price); const stock = Number(productDraft.stock); const costPrice = Number(productDraft.costPrice || 0); const discountValue = Number(productDraft.discountValue || 0); if (!code || !name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) { setProductError('Barcode, product name, valid selling price and stock are required.'); return } if (productDraft.discountStart && productDraft.discountEnd && productDraft.discountEnd < productDraft.discountStart) { setProductError('Offer end date must be on or after the start date.'); return } if (products.some(p => p.barcode === code)) { setProductError('This barcode is already registered. Please edit the existing product.'); return } if (productDraft.discountType === 'percent' && (discountValue < 0 || discountValue > 100)) { setProductError('Percentage discount must be between 0 and 100.'); return } if (productDraft.discountType === 'fixed' && (discountValue < 0 || discountValue > price)) { setProductError('Fixed discount cannot exceed the selling price.'); return } const product: Product = { id: Date.now(), barcode: code, name, category: productDraft.category, price, costPrice, stock, discountType: productDraft.discountType, discountValue, discountStart: productDraft.discountStart || undefined, discountEnd: productDraft.discountEnd || undefined }; const next = [...products, product]; setProducts(next); localStorage.setItem('quickpos-products', JSON.stringify(next)); setShowProductForm(false); setProductDraft({ barcode: '', name: '', category: 'Grocery', costPrice: '', price: '', stock: '', discountType: 'none', discountValue: '0', discountStart: '', discountEnd: '' }); setProductError(''); }

  const checkout = () => {
    if (!cart.length || paid) return
    const now = new Date()
    const number = `QP-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${String(now.getTime()).slice(-5)}`
    const sale = { id: number, invoiceNumber: number, date: now.toISOString(), items: cart.map(item => ({ productId: item.product.id, barcode: item.product.barcode, name: item.product.name, qty: item.qty, unitPrice: item.product.price, discount: productDiscount(item.product) })), subtotal, discount: totalDiscount, total }
    const nextSales = [sale, ...sales]
    setSales(nextSales); localStorage.setItem('quickpos-sales', JSON.stringify(nextSales))
    const nextProducts = products.map(product => {
      const sold = cart.find(item => item.product.id === product.id)
      return sold ? { ...product, stock: Math.max(0, product.stock - sold.qty) } : product
    })
    setProducts(nextProducts); localStorage.setItem('quickpos-products', JSON.stringify(nextProducts))
    setInvoiceNumber(number); setInvoiceDate(now); setPaid(true)
  }
  const installApp = async () => { if (!installPrompt) return; await installPrompt.prompt(); setInstallPrompt(null) }
  const printInvoice = () => window.print()
  const downloadInvoicePdf = async () => {
    const invoice = document.querySelector<HTMLElement>('.invoice-preview')
    if (!invoice) return
    const options = {
      margin: [10, 10, 10, 10],
      filename: `${invoiceNumber || 'QuickPOS-invoice'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    }
    await html2pdf().set(options).from(invoice).save()
  }
  const startNewSale = () => { setCart([]); setDiscount(0); setPaid(false); setInvoiceNumber(''); setInvoiceDate(null); }
  const nav = [{ label: 'Dashboard', icon: LayoutDashboard }, { label: 'New Sale', icon: ShoppingCart }, { label: 'Products', icon: Package }, { label: 'Inventory', icon: Boxes }, { label: 'Sales History', icon: ReceiptText }, { label: 'Reports', icon: ChartNoAxesCombined }]
  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark">Q</div><div><b>QuickPOS</b><small>RETAIL MANAGEMENT</small></div><button className="close-menu" onClick={() => setMobileMenu(false)}><X size={18}/></button></div>
      <div className="store-switch"><div className="store-icon">S</div><div><b>Supermarket</b><small>Main Branch</small></div><ChevronDown size={16}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.label} className={`nav-item ${page === item.label ? 'active' : ''}`} onClick={() => {setPage(item.label);setMobileMenu(false)}}><item.icon size={18}/><span>{item.label}</span>{item.label === 'New Sale' && <span className="nav-pill">POS</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><b>Need a hand?</b><p>Quick help for your daily store operations.</p><button onClick={() => alert('Help centre coming soon.')}>Visit Help Centre <ArrowUpRight size={14}/></button></div><button className="nav-item" onClick={() => setPage('Settings')}><Settings size={18}/>Settings</button><div className="profile"><div className="avatar">A</div><div><b>Admin User</b><small>Store Administrator</small></div><ChevronDown size={16}/></div></div>
    </aside>
    {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="menu-toggle" onClick={() => setMobileMenu(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{page}</b></div></div><div className="top-actions"><div className={`status ${isOnline ? 'online-status' : 'offline-status'}`}><span/> {isOnline ? 'Online · Local data saved' : 'Offline · Working locally'}</div>{installPrompt && <button className="install-app-button" onClick={installApp}>Install App</button>}<button className="icon-button" aria-label="Notifications"><Bell size={18}/><i/></button><div className="top-avatar">A</div></div></header>
      <div className="content">
        {scannerOpen && <div className="modal-backdrop scanner-backdrop" onClick={()=>setScannerOpen(false)}><section className="scanner-modal" onClick={e=>e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">BARCODE SCANNER</span><h2>Scan product barcode</h2><p>Point the rear camera at the product barcode.</p></div><button className="icon-button" onClick={()=>setScannerOpen(false)}><X/></button></div><div id="quickpos-camera-reader" className="camera-reader"/>{scannerError && <p className="form-error">{scannerError}</p>}<button className="secondary-button" onClick={()=>setScannerOpen(false)}>Close scanner</button></section></div>}
        {showProductForm && <div className="modal-backdrop" onClick={() => setShowProductForm(false)}><section className="product-modal" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">PRODUCT CATALOGUE</span><h2>Register new product</h2><p>Barcode scanned · Add product details and its automatic discount.</p></div><button className="icon-button" onClick={() => setShowProductForm(false)}><X/></button></div><div className="form-grid"><label>Barcode<input value={productDraft.barcode} onChange={e=>setProductDraft({...productDraft,barcode:e.target.value})} placeholder="Scan or enter barcode"/></label><label>Product name<input value={productDraft.name} onChange={e=>setProductDraft({...productDraft,name:e.target.value})} placeholder="e.g. Milk Powder 400g"/></label><label>Category<select value={productDraft.category} onChange={e=>setProductDraft({...productDraft,category:e.target.value})}><option>Grocery</option><option>Dairy</option><option>Biscuits</option><option>Beverages</option><option>Personal Care</option><option>Home Care</option><option>Frozen</option><option>Other</option></select></label><label>Cost price (LKR)<input type="number" min="0" value={productDraft.costPrice} onChange={e=>setProductDraft({...productDraft,costPrice:e.target.value})} placeholder="Optional"/></label><label>Selling price (LKR)<input type="number" min="0" value={productDraft.price} onChange={e=>setProductDraft({...productDraft,price:e.target.value})} placeholder="1250.00"/></label><label>Opening stock<input type="number" min="0" value={productDraft.stock} onChange={e=>setProductDraft({...productDraft,stock:e.target.value})} placeholder="50"/></label><label>Discount type<select value={productDraft.discountType} onChange={e=>setProductDraft({...productDraft,discountType:e.target.value as 'percent'|'fixed'|'none'})}><option value="none">No discount</option><option value="percent">Percentage (%)</option><option value="fixed">Fixed amount (LKR)</option></select></label><label>Discount value<input type="number" min="0" disabled={productDraft.discountType==='none'} value={productDraft.discountValue} onChange={e=>setProductDraft({...productDraft,discountValue:e.target.value})}/></label><label>Offer starts (optional)<input type="date" value={productDraft.discountStart} onChange={e=>setProductDraft({...productDraft,discountStart:e.target.value})}/></label><label>Offer ends (optional)<input type="date" value={productDraft.discountEnd} onChange={e=>setProductDraft({...productDraft,discountEnd:e.target.value})}/></label></div>{productError && <p className="form-error">{productError}</p>}<div className="modal-actions"><button className="secondary-button" onClick={()=>setShowProductForm(false)}>Cancel</button><button className="primary-button" onClick={saveProduct}><Plus size={16}/> Register product</button></div></section></div>}
        {page === 'Dashboard' ? <>
          <div className="page-heading"><div><div className="eyebrow">SATURDAY, 19 DECEMBER 2026</div><h1>Good evening, Admin <span>✦</span></h1><p>Here's what's happening at your store today.</p></div><button className="primary-button" onClick={() => setPage('New Sale')}><Plus size={17}/> Create new sale</button></div>
          <section className="stats-grid"><Stat icon={<Wallet/>} label="Today's revenue" value="Rs. 84,250.00" trend="12.8%" note="vs. yesterday" tone="blue"/><Stat icon={<ShoppingBag/>} label="Total transactions" value="126" trend="8.2%" note="vs. yesterday" tone="green"/><Stat icon={<ChartNoAxesCombined/>} label="Average order value" value="Rs. 668.65" trend="4.6%" note="vs. yesterday" tone="purple"/><Stat icon={<Boxes/>} label="Low stock items" value="08" trend="Needs attention" note="6 items below threshold" tone="orange" warning/></section>
          <div className="dashboard-grid"><section className="panel sales-panel"><div className="panel-head"><div><h2>Sales overview</h2><p>Track your store's performance</p></div><select defaultValue="7 days"><option>7 days</option><option>30 days</option><option>12 months</option></select></div><div className="chart-summary"><strong>Rs. 486,320.00</strong><span className="positive">↗ 10.4%</span><small>Total sales this week</small></div><div className="chart"><div className="y-labels"><span>100k</span><span>75k</span><span>50k</span><span>25k</span><span>0</span></div><div className="chart-area"><div className="grid-lines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 650 190" preserveAspectRatio="none" aria-label="Sales trend chart"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity=".2"/><stop offset="100%" stopColor="#3b82f6" stopOpacity="0"/></linearGradient></defs><path d="M0 139 C35 127 52 145 92 112 S145 119 184 98 S238 113 276 76 S330 93 368 65 S420 91 460 54 S516 72 552 40 S610 51 650 19 L650 190 L0 190Z" fill="url(#fill)"/><path d="M0 139 C35 127 52 145 92 112 S145 119 184 98 S238 113 276 76 S330 93 368 65 S420 91 460 54 S516 72 552 40 S610 51 650 19" fill="none" stroke="#3478ed" strokeWidth="3" strokeLinecap="round"/></svg><div className="x-labels"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div></div></section>
          <section className="panel stock-panel"><div className="panel-head"><div><h2>Stock alerts</h2><p>Products running low</p></div><button className="text-button" onClick={() => setPage('Inventory')}>View all <ArrowUpRight size={14}/></button></div>{products.filter(p=>p.stock<Number(settings.lowStockThreshold || 10)).map(p=><div className="stock-row" key={p.id}><div className="product-dot">{p.name[0]}</div><div className="stock-info"><b>{p.name}</b><small>{p.category}</small></div><span className={`stock-count ${p.stock<10?'danger':''}`}>{p.stock} left</span></div>)}</section></div>
          <section className="panel quick-panel"><div className="panel-head"><div><h2>Quick actions</h2><p>Common tasks, one click away</p></div></div><div className="quick-actions"><Quick icon={<ScanBarcode/>} title="Scan & sell" desc="Start a new transaction" onClick={()=>setPage('New Sale')}/><Quick icon={<Package/>} title="Add product" desc="Update your catalogue" onClick={()=>setPage('Products')}/><Quick icon={<ReceiptText/>} title="Sales history" desc="Review past invoices" onClick={()=>setPage('Sales History')}/><Quick icon={<ChartNoAxesCombined/>} title="View reports" desc="Analyse store performance" onClick={()=>setPage('Reports')}/></div></section>
        </> : page === 'New Sale' ? <>
          <div className="page-heading"><div><div className="eyebrow">POINT OF SALE</div><h1>New sale</h1><p>Scan products or search your catalogue to add items.</p></div><div className="sale-badge"><span/> New transaction</div></div>
          {paid && <div className="success-banner no-print">✓ Sale completed in this demo. Your bilingual invoice is ready.<div className="success-actions"><button className="download-pdf-button" onClick={downloadInvoicePdf}><Download size={14}/> Download PDF</button><button onClick={printInvoice}>Print Invoice</button><button onClick={startNewSale}>New sale</button></div></div>}
          {paid && <section className="invoice-preview" aria-label="Bilingual invoice preview"><div className="invoice-topline"><div className="invoice-shop-name">{settings.storeName || 'අලුත් කඩේ'}</div><div className="invoice-title-block"><h2>INVOICE <span>/</span> බිල්පත</h2></div></div><div className="invoice-meta"><div><span>Invoice No / බිල් අංකය</span><b>{invoiceNumber}</b></div><div><span>Date / දිනය</span><b>{invoiceDate ? invoiceDate.toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</b></div></div><div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Product / භාණ්ඩය</th><th>Qty / ප්‍රමාණය</th><th>Unit Price / ඒකක මිල</th><th>Discount / වට්ටම</th><th className="invoice-number">Amount / මුදල</th></tr></thead><tbody>{cart.map(item => { const unitDiscount = productDiscount(item.product); const lineTotal = (item.product.price - unitDiscount) * item.qty; return <tr key={item.product.id}><td><b>{item.product.name}</b><small>{item.product.barcode}</small></td><td>{item.qty}</td><td>{money(item.product.price)}</td><td>{unitDiscount > 0 ? money(unitDiscount * item.qty) : '—'}</td><td className="invoice-number">{money(lineTotal)}</td></tr> })}</tbody></table></div><div className="invoice-bottom"><div className="invoice-totals"><div><span>Subtotal / උප එකතුව</span><b>{money(subtotal)}</b></div><div><span>Product Discount / භාණ්ඩ වට්ටම්</span><b>− {money(automaticDiscount)}</b></div>{discount > 0 && <div><span>Extra Discount / අමතර වට්ටම</span><b>− {money(Math.min(discount, Math.max(0, subtotal-automaticDiscount)))}</b></div>}<div className="invoice-grand-total"><span>Total / මුළු මුදල</span><b>{money(total)}</b></div></div></div><div className="invoice-footer"><b>THANK YOU!</b><span>ස්තුතියි! නැවතත් එන්න.</span><small>Contact / විමසීම්: {settings.contact || '07X XXX XXXX'}</small></div></section>}
          <div className="pos-layout"><section className="panel catalogue"><div className="scan-input"><ScanBarcode size={20}/><input value={barcode} onChange={e=>setBarcode(e.target.value)} onKeyDown={e=>e.key==='Enter'&&!paid&&scan()} disabled={paid} placeholder="Enter barcode manually..."/><button className="manual-add-button" onClick={scan} disabled={paid || !barcode.trim()}>Add manually</button><button className="camera-scan-button" onClick={()=>setScannerOpen(true)} disabled={paid}><ScanBarcode size={15}/> Scan with camera</button></div><div className="search-input"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products by name, barcode or category"/></div><div className="catalogue-head"><b>Product catalogue</b><span>{filtered.length} products</span></div><div className="product-grid">{filtered.map(p=><button className="product-card" key={p.id} onClick={()=>add(p)}><div className="product-art">{p.name.split(' ').slice(0,2).map(x=>x[0]).join('')}</div><div className="product-card-info"><small>{p.category}</small><b>{p.name}</b><strong>{money(p.price)}</strong><span>{p.stock} in stock</span></div><span className="add-product"><Plus size={16}/></span></button>)}</div></section>
          <section className="panel cart-panel"><div className="cart-title"><div><h2>Current order</h2><p>{cart.reduce((s,i)=>s+i.qty,0)} items in cart</p></div><button className="clear-button" onClick={()=>setCart([])} disabled={!cart.length}><Trash2 size={15}/> Clear</button></div><div className="cart-items">{cart.length===0?<div className="empty-cart"><div><ShoppingCart size={27}/></div><b>Your cart is empty</b><p>Scan a barcode or select a product to get started.</p></div>:cart.map(i=><div className="cart-item" key={i.product.id}><div className="cart-product-icon">{i.product.name[0]}</div><div className="cart-product"><b>{i.product.name}</b><small>{money(i.product.price - productDiscount(i.product))} each {productDiscount(i.product)>0 && <del>{money(i.product.price)}</del>}</small><div className="qty-control"><button disabled={paid} onClick={()=>changeQty(i.product.id,-1)}><Minus size={13}/></button><span>{i.qty}</span><button disabled={paid} onClick={()=>changeQty(i.product.id,1)}><Plus size={13}/></button></div></div><strong>{money((i.product.price-productDiscount(i.product))*i.qty)}</strong><button className="remove-item" disabled={paid} onClick={()=>setCart(old=>old.filter(x=>x.product.id!==i.product.id))}><X size={15}/></button></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><b>{money(subtotal)}</b></div>{automaticDiscount>0 && <div><span>Product discounts</span><b className="discount-green">− {money(automaticDiscount)}</b></div>}<div className="discount-row"><label htmlFor="discount">Extra bill discount (LKR)</label><input id="discount" type="number" min="0" max={subtotal} value={discount} disabled={paid} onChange={e=>setDiscount(Math.min(subtotal,Math.max(0,Number(e.target.value))))}/></div><div className="total-row"><b>Total due</b><strong>{money(total)}</strong></div><button className="checkout-button" disabled={!cart.length} onClick={checkout}>Complete sale <ArrowUpRight size={17}/></button><small className="secure-note">Demo mode · No real payment is processed</small></div></section></div>
        </> : page === 'Sales History' ? <SalesHistory sales={sales} /> : page === 'Settings' ? <SettingsPage settings={settings} setSettings={setSettings} onSave={saveSettings} saved={settingsSaved} /> : <GenericPage page={page} products={products} onNewSale={()=>setPage('New Sale')} onAddProduct={()=>{setProductDraft({ barcode:'', name:'', category:'Grocery', costPrice:'', price:'', stock:'', discountType:'none', discountValue:'0', discountStart:'', discountEnd:'' });setProductError('');setShowProductForm(true)}}/>}
      </div>
    </main>
  </div>
}

function SalesHistory({sales}:{sales:any[]}) {
  const [query,setQuery] = useState('')
  const filtered = sales.filter(s => `${s.invoiceNumber} ${s.items?.map((i:any)=>i.name).join(' ') || ''}`.toLowerCase().includes(query.toLowerCase()))
  const revenue = sales.reduce((sum,s)=>sum+Number(s.total||0),0)
  return <><div className="page-heading"><div><div className="eyebrow">TRANSACTION RECORDS</div><h1>Sales History</h1><p>Every completed sale is saved automatically on this device.</p></div><span className="sale-badge"><span/> {sales.length} saved sales</span></div>
    <section className="stats-grid sales-history-stats"><Stat icon={<ReceiptText/>} label="Total transactions" value={String(sales.length)} trend="Saved" note="all completed sales" tone="blue"/><Stat icon={<Wallet/>} label="Total revenue" value={money(revenue)} trend="Saved" note="from recorded sales" tone="green"/><Stat icon={<ShoppingBag/>} label="Items sold" value={String(sales.reduce((sum,s)=>sum+(s.items||[]).reduce((n:number,i:any)=>n+Number(i.qty||0),0),0))} trend="Saved" note="total units" tone="purple"/><Stat icon={<Boxes/>} label="Storage" value="On device" trend="Offline" note="browser local storage" tone="orange"/></section>
    <section className="panel generic-panel"><div className="panel-head"><div><h2>Completed transactions</h2><p>Newest sales appear first. Records remain available offline on this device.</p></div><span className="table-count">{filtered.length} records</span></div><div className="search-input"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search invoice number or product name"/></div>
    {filtered.length ? <div className="table-wrap"><table><thead><tr><th>INVOICE NO.</th><th>DATE & TIME</th><th>ITEMS</th><th>SUBTOTAL</th><th>DISCOUNT</th><th>TOTAL</th></tr></thead><tbody>{filtered.map(s=><tr key={s.id}><td><b>{s.invoiceNumber}</b></td><td>{new Date(s.date).toLocaleString('en-LK')}</td><td>{(s.items||[]).reduce((n:number,i:any)=>n+Number(i.qty||0),0)} items</td><td>{money(Number(s.subtotal||0))}</td><td>{money(Number(s.discount||0))}</td><td><b>{money(Number(s.total||0))}</b></td></tr>)}</tbody></table></div> : <div className="empty-state"><div><ReceiptText/></div><h2>{sales.length ? 'No matching sales' : 'No sales recorded yet'}</h2><p>{sales.length ? 'Try another invoice number or product name.' : 'Complete a sale from New Sale. It will automatically appear here.'}</p></div>}</section></>
}

function Stat({icon,label,value,trend,note,tone,warning=false}:{icon:React.ReactNode,label:string,value:string,trend:string,note:string,tone:string,warning?:boolean}){return <div className="stat-card"><div className="stat-top"><div className={`stat-icon ${tone}`}>{icon}</div>{warning?<span className="warning-tag"><AlertTriangle size={12}/> Alert</span>:<span className="trend">↗ {trend}</span>}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{warning?note:<><span>{trend}</span> {note}</>}</div></div>}
function Quick({icon,title,desc,onClick}:{icon:React.ReactNode,title:string,desc:string,onClick:()=>void}){return <button className="quick-action" onClick={onClick}><div>{icon}</div><section><b>{title}</b><small>{desc}</small></section><ArrowUpRight size={16}/></button>}
function GenericPage({page,products,onNewSale,onAddProduct}:{page:string,products:Product[],onNewSale:()=>void,onAddProduct:()=>void}){return <><div className="page-heading"><div><div className="eyebrow">STORE MANAGEMENT</div><h1>{page}</h1><p>Manage your supermarket operations from one place.</p></div>{page==='Products'&&<button className="primary-button" onClick={onAddProduct}><Plus size={17}/> Add product</button>}</div><section className="panel generic-panel">{page==='Products'||page==='Inventory'?<><div className="panel-head"><div><h2>{page==='Products'?'Product catalogue':'Stock overview'}</h2><p>Demo catalogue · Sample product data</p></div><span className="table-count">{products.length} products</span></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>BARCODE</th><th>CATEGORY</th><th>SELLING PRICE</th><th>DISCOUNT</th><th>STOCK</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td className="mono">{p.barcode}</td><td>{p.category}</td><td>{money(p.price)}</td><td>{p.discountType==='none'?'—':p.discountType==='percent'?`${p.discountValue}%`:`${money(p.discountValue)} off`}</td><td><span className={p.stock<10?'stock-count danger':'stock-count'}>{p.stock} units</span></td></tr>)}</tbody></table></div></>:<div className="empty-state"><div><PageIcon page={page}/></div><h2>{page} workspace</h2><p>This module is included in the QuickPOS roadmap and will be connected to the database in the next development phase.</p><button className="primary-button" onClick={onNewSale}>Go to New Sale <ArrowUpRight size={16}/></button></div>}</section></>}
function PageIcon({page}:{page:string}){return page==='Reports'?<ChartNoAxesCombined/>:page==='Sales History'?<ReceiptText/>:<Settings/>}


function SettingsPage({settings,setSettings,onSave,saved}:{settings:{storeName:string;contact:string;lowStockThreshold:number},setSettings:(v:any)=>void,onSave:()=>void,saved:boolean}) {
  return <><div className="page-heading"><div><div className="eyebrow">QUICKPOS CONFIGURATION</div><h1>Settings</h1><p>Manage store details and point-of-sale preferences.</p></div></div><section className="panel settings-panel"><div className="panel-head"><div><h2>Store information</h2><p>These details appear on printed and downloaded invoices.</p></div></div><div className="settings-grid"><label>Shop name / වෙළඳසැලේ නම<input value={settings.storeName} onChange={e=>setSettings({...settings,storeName:e.target.value})} placeholder="අලුත් කඩේ"/></label><label>Contact number / දුරකථන අංකය<input value={settings.contact} onChange={e=>setSettings({...settings,contact:e.target.value})} placeholder="07X XXX XXXX"/></label><label>Low stock alert threshold<input type="number" min="0" value={settings.lowStockThreshold} onChange={e=>setSettings({...settings,lowStockThreshold:Number(e.target.value)})}/></label><label>Currency<input value="Sri Lankan Rupee (LKR)" disabled readOnly/></label></div><div className="settings-note"><b>Data storage</b><p>Settings, products, cart and sales are currently saved in this browser on this device. Cloud sync is not connected yet.</p></div><div className="settings-actions">{saved && <span className="settings-saved">Settings saved successfully.</span>}<button className="primary-button" onClick={onSave}>Save settings</button></div></section></>
}
