// ── DATA ──
// Load from localStorage or use default dataset
let products = JSON.parse(localStorage.getItem('inv_products')) || [
  {id:1,name:'Wireless Mouse',sku:'WM-001',cat:'Electronics',price:650,qty:45,threshold:10,supplier:'TechSource PH',location:'Aisle A-1',desc:'Ergonomic 2.4GHz wireless mouse', image: null},
  {id:2,name:'Mechanical Keyboard',sku:'KB-002',cat:'Electronics',price:2800,qty:8,threshold:10,supplier:'TechSource PH',location:'Aisle A-2',desc:'RGB mechanical gaming keyboard', image: null},
];

let editingId = null;
let imgDataUrl = '';

function save() {
  try {
    localStorage.setItem('inv_products', JSON.stringify(products));
  } catch (e) {
    toast('Storage full! Try using smaller images.', false);
  }
}

// ── HELPERS ──
const fmt = n => '₱' + Number(n).toLocaleString('en-PH', {minimumFractionDigits:0,maximumFractionDigits:0});

function status(p) {
  if (p.qty === 0) return {label:'Out of Stock', cls:'badge-red', dot:'dot-red', type:'out'};
  if (p.qty <= p.threshold) return {label:'Low Stock', cls:'badge-amber', dot:'dot-amber', type:'low'};
  return {label:'In Stock', cls:'badge-green', dot:'dot-green', type:'ok'};
}

function catColor(i) {
  const c = ['#6366f1','#10b981','#f59e0b','#3b82f6','#ec4899','#8b5cf6','#14b8a6'];
  return c[i % c.length];
}

// ── TOAST ──
function toast(msg, ok=true) {
  const t = document.getElementById('toast');
  t.innerHTML = `<svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" width="16" height="16"><polyline points="${ok?'20 6 9 17 4 12':'18 6 6 18 6 6 18 18'}"/></svg> ${msg}`;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ── NAVIGATION ──
const pages = {
  dashboard: {title:'Dashboard', sub:'Welcome back — here\'s what\'s happening today.'},
  add: {title:'Add Product', sub:'Fill in the details to add a new product to inventory.'},
  view: {title:'View Inventory', sub:'Browse, search, and manage all your products.'},
  update: {title:'Update Stock', sub:'Quickly adjust stock quantities across all items.'},
  alerts: {title:'Low Stock Alerts', sub:'Items that need immediate restocking attention.'},
  value: {title:'Inventory Value', sub:'Financial breakdown of your current inventory.'}
};

function nav(page, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-'+page).classList.add('active');
  if (el) el.classList.add('active');
  document.getElementById('page-title').textContent = pages[page].title;
  document.getElementById('page-subtitle').textContent = pages[page].sub;
  refresh();
}

// ── REFRESH ALL ──
function refresh() {
  computeStats();
  renderDash();
  renderInventory();
  renderUpdate();
  renderAlerts();
  renderValue();
  renderCatFilters();
}

function computeStats() {
  const total = products.length;
  const totalVal = products.reduce((s,p) => s + p.price * p.qty, 0);
  const low = products.filter(p => p.qty <= p.threshold).length;
  const cats = new Set(products.map(p => p.cat)).size;
  document.getElementById('d-total').textContent = total;
  document.getElementById('d-value').textContent = fmt(totalVal);
  document.getElementById('d-low').textContent = low;
  document.getElementById('d-cats').textContent = cats;
  document.getElementById('alert-count').textContent = low;
  document.getElementById('alert-count').style.display = low ? '' : 'none';
}

// ── DASHBOARD ──
function renderDash() {
  const recent = [...products].sort((a,b) => b.id - a.id).slice(0, 6);
  const tb = document.getElementById('dash-table');
  tb.innerHTML = recent.map(p => {
    const s = status(p);
    return `<tr>
      <td><div class="product-name">${p.name}</div><div class="product-sku">${p.sku}</div></td>
      <td><span class="badge badge-blue">${p.cat}</span></td>
      <td>${fmt(p.price)}</td>
      <td style="font-weight:500">${p.qty}</td>
      <td><span class="badge ${s.cls}"><span class="dot ${s.dot}"></span>${s.label}</span></td>
    </tr>`;
  }).join('');

  const cats = {};
  products.forEach(p => { cats[p.cat] = (cats[p.cat]||0) + p.price * p.qty; });
  const maxVal = Math.max(...Object.values(cats), 0);
  const sorted = Object.entries(cats).sort((a,b) => b[1] - a[1]);

  document.getElementById('cat-bars').innerHTML = sorted.map((c,i) => {
    const percentage = maxVal > 0 ? Math.round(c[1]/maxVal*100) : 0;
    return `
    <div class="cat-bar">
      <div class="cat-name">${c[0]}</div>
      <div class="cat-track"><div class="cat-fill" style="width:${percentage}%;background:${catColor(i)}"></div></div>
      <div class="cat-val">${fmt(c[1])}</div>
    </div>`;
  }).join('');

  const alerts = products.filter(p => p.qty <= p.threshold).sort((a,b) => a.qty - b.qty).slice(0,3);
  document.getElementById('dash-alerts').innerHTML = alerts.length
    ? alerts.map(p => {
        const s = status(p);
        return `<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid #f3f4f6">
          <div>
            <div style="font-size:13px;font-weight:500">${p.name}</div>
            <div style="font-size:11.5px;color:var(--muted)">Qty: <b>${p.qty}</b> / Threshold: ${p.threshold}</div>
          </div>
          <span class="badge ${s.cls}">${s.label}</span>
        </div>`;
      }).join('')
    : '<div style="text-align:center;padding:20px;color:var(--muted);font-size:13px">✅ All items well stocked</div>';
}

// ── INVENTORY TABLE ──
function renderInventory() {
  const q = document.getElementById('search-input').value.toLowerCase();
  const cat = document.getElementById('cat-filter').value;
  const st = document.getElementById('status-filter').value;
  const sort = document.getElementById('sort-filter').value;

  let list = products.filter(p => {
    const m = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.supplier||'').toLowerCase().includes(q);
    const c = !cat || p.cat === cat;
    const s = !st || status(p).type === st;
    return m && c && s;
  });

  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
  else if (sort === 'qty-asc') list.sort((a,b) => a.qty - b.qty);
  else if (sort === 'qty-desc') list.sort((a,b) => b.qty - a.qty);
  else if (sort === 'price') list.sort((a,b) => b.price - a.price);
  else if (sort === 'value') list.sort((a,b) => (b.price*b.qty) - (a.price*a.qty));

  document.getElementById('inv-count').textContent = `${list.length} of ${products.length} products`;
  const tb = document.getElementById('inv-table');

  if (!list.length) {
    tb.innerHTML = `<tr><td colspan="8"><div class="empty-state">No products found</div></td></tr>`;
    return;
  }

  tb.innerHTML = list.map(p => {
    const s = status(p);
    const pct = p.threshold > 0 ? Math.min(100, Math.round(p.qty / p.threshold * 100)) : 100;

    const imgHtml = p.image
      ? `<img src="${p.image}" style="width:32px; height:32px; border-radius:4px; object-fit:cover; margin-right:10px;">`
      : `<div style="width:32px; height:32px; border-radius:4px; background:#f3f4f6; margin-right:10px; display:inline-flex; align-items:center; justify-content:center; color:#cbd5e1;"><svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg></div>`;

    return `<tr>
      <td>
        <div style="display:flex; align-items:center;">
          ${imgHtml}
          <div>
            <div class="product-name">${p.name}</div>
            <div class="product-sku">${p.supplier || '—'}</div>
          </div>
        </div>
      </td>
      <td><span class="badge badge-blue">${p.cat}</span></td>
      <td><span class="product-sku">${p.sku}</span></td>
      <td style="font-weight:500">${fmt(p.price)}</td>
      <td>
        <div style="font-weight:500;font-size:13px">${p.qty} <span style="color:var(--muted);font-weight:400;font-size:11.5px">/ min ${p.threshold}</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${s.type==='out'?'var(--danger)':s.type==='low'?'var(--warn)':'var(--success)'}"></div></div>
      </td>
      <td style="font-weight:500">${fmt(p.price * p.qty)}</td>
      <td><span class="badge ${s.cls}"><span class="dot ${s.dot}"></span>${s.label}</span></td>
      <td><button class="btn btn-outline btn-icon" onclick="openEdit(${p.id})">Edit</button></td>
    </tr>`;
  }).join('');
}

// ── UPDATE STOCK ──
function adjustQty(id, delta) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  p.qty = Math.max(0, p.qty + delta);
  save(); refresh();
}

function setQty(id, val) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  p.qty = Math.max(0, parseInt(val) || 0);
  save(); refresh();
  toast('Stock updated for ' + p.name);
}

function renderUpdate() {
  const q = (document.getElementById('update-search').value||'').toLowerCase();
  const cat = document.getElementById('update-cat').value;
  let list = products.filter(p => {
    const m = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    const c = !cat || p.cat === cat;
    return m && c;
  }).sort((a,b) => a.name.localeCompare(b.name));

  const grid = document.getElementById('update-grid');
  if (!list.length) { grid.innerHTML = '<div class="empty-state">No products found</div>'; return; }
  grid.innerHTML = list.map(p => {
    const s = status(p);
    return `<div class="update-card">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:4px">
        <div>
          <div class="update-card-name">${p.name}</div>
          <div class="update-card-meta">${p.sku} · ${p.cat}</div>
        </div>
        <span class="badge ${s.cls}">${s.label}</span>
      </div>
      <div class="update-card-qty">
        <div class="qty-ctrl">
          <button class="qty-btn" onclick="adjustQty(${p.id},-1)">−</button>
          <span class="qty-num" id="qty-${p.id}">${p.qty}</span>
          <button class="qty-btn" onclick="adjustQty(${p.id},+1)">+</button>
        </div>
        <input type="number" class="update-input" id="qtyinp-${p.id}" value="${p.qty}" min="0" onchange="setQty(${p.id},this.value)">
      </div>
    </div>`;
  }).join('');
}

// ── ALERTS, VALUE, FILTERS ──
function renderCatFilters() {
  const cats = [...new Set(products.map(p => p.cat))].sort();
  const opts = '<option value="">All Categories</option>' + cats.map(c => `<option>${c}</option>`).join('');
  ['cat-filter','update-cat'].forEach(id => {
    const el = document.getElementById(id);
    if(el) {
      const cur = el.value;
      el.innerHTML = opts;
      if (cats.includes(cur)) el.value = cur;
    }
  });
}

function renderAlerts() {
  const low = products.filter(p => p.qty <= p.threshold).sort((a,b) => a.qty - b.qty);
  const el = document.getElementById('alerts-container');
  if (!low.length) {
    el.innerHTML = `<div class="empty-state">All items are well stocked!</div>`; return;
  }
  el.innerHTML = low.map(p => {
    const s = status(p);
    return `<div class="alert-card ${s.type}">
        <div class="alert-info">
          <div class="alert-name">${p.name}</div>
          <div class="alert-meta">${p.sku} · ${p.cat}</div>
          <div style="font-size:12px;margin-top:4px"><b>${p.qty}</b> / ${p.threshold} min</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="openEdit(${p.id})">Restock</button>
      </div>`;
  }).join('');
}

function renderValue() {
  const totalVal = products.reduce((s,p) => s + p.price * p.qty, 0);
  const avgVal = products.length ? totalVal / products.length : 0;
  const topProd = [...products].sort((a,b) => (b.price*b.qty) - (a.price*a.qty))[0];

  document.getElementById('v-total').textContent = fmt(totalVal);
  document.getElementById('v-avg').textContent = fmt(avgVal);
  if (topProd) {
    document.getElementById('v-top').textContent = topProd.name;
    document.getElementById('v-top-val').textContent = fmt(topProd.price * topProd.qty);
  }
}

// ── ADD PRODUCT ──
function handleImageFile(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = e => {
    imgDataUrl = e.target.result;
    document.getElementById('upload-placeholder').style.display = 'none';
    document.getElementById('upload-preview').style.display = '';
    document.getElementById('preview-img-box').src = imgDataUrl;
    document.getElementById('prev-img').src = imgDataUrl;
    document.getElementById('prev-img').style.display = '';
    document.getElementById('prev-placeholder').style.display = 'none';
    updatePreview();
  };
  r.readAsDataURL(file);
}

function handleDrop(e) {
  e.preventDefault();
  document.getElementById('drop-zone').classList.remove('drag');
  handleImageFile(e.dataTransfer.files[0]);
}

function updatePreview() {
  document.getElementById('prev-name').textContent = document.getElementById('f-name').value || 'Product Name';
  document.getElementById('prev-sku').textContent = 'SKU: ' + (document.getElementById('f-sku').value || '—');
  document.getElementById('prev-cat').textContent = document.getElementById('f-cat').value;
  const p = parseFloat(document.getElementById('f-price').value);
  document.getElementById('prev-price').textContent = p ? fmt(p) : '—';
  const q = document.getElementById('f-qty').value;
  document.getElementById('prev-qty').textContent = q !== '' ? q + ' units' : '—';
}

function saveProduct() {
  const name = document.getElementById('f-name').value.trim();
  const sku = document.getElementById('f-sku').value.trim();
  const price = parseFloat(document.getElementById('f-price').value);
  const qty = parseInt(document.getElementById('f-qty').value);

  if (!name || !sku || isNaN(price) || isNaN(qty)) { toast('Please fill required fields', false); return; }
  if (products.some(p => p.sku === sku)) { toast('SKU already exists', false); return; }

  products.push({
    id: Date.now(),
    name,
    sku,
    cat: document.getElementById('f-cat').value,
    supplier: document.getElementById('f-supplier').value.trim(),
    price,
    qty,
    threshold: parseInt(document.getElementById('f-threshold').value) || 10,
    location: document.getElementById('f-location').value.trim(),
    desc: document.getElementById('f-desc').value.trim(),
    image: imgDataUrl
  });

  save();
  refresh();
  clearForm();
  toast('Product added!');
  nav('view', document.querySelector('[data-page=view]'));
}

function clearForm() {
  ['f-name','f-sku','f-price','f-qty','f-threshold','f-supplier','f-location','f-desc'].forEach(id => document.getElementById(id).value = '');
  imgDataUrl = '';
  document.getElementById('upload-placeholder').style.display = '';
  document.getElementById('upload-preview').style.display = 'none';
  document.getElementById('prev-img').style.display = 'none';
  document.getElementById('prev-placeholder').style.display = '';
  updatePreview();
}

// ── EDIT MODAL ──
function openEdit(id) {
  editingId = id;
  const p = products.find(x => x.id === id);
  document.getElementById('e-name-i').value = p.name;
  document.getElementById('e-sku-i').value = p.sku;
  document.getElementById('e-cat-i').value = p.cat;
  document.getElementById('e-supplier-i').value = p.supplier || '';
  document.getElementById('e-price-i').value = p.price;
  document.getElementById('e-qty-i').value = p.qty;
  document.getElementById('e-threshold-i').value = p.threshold;
  document.getElementById('e-location-i').value = p.location || '';
  document.getElementById('edit-modal').classList.add('open');
}

function updateProduct() {
  const p = products.find(x => x.id === editingId);
  if (!p) return;

  const newSku = document.getElementById('e-sku-i').value.trim();
  if (products.some(x => x.sku === newSku && x.id !== editingId)) {
    toast('SKU already in use by another product', false);
    return;
  }

  p.name = document.getElementById('e-name-i').value.trim() || p.name;
  p.sku = newSku;
  p.cat = document.getElementById('e-cat-i').value;
  p.price = parseFloat(document.getElementById('e-price-i').value) || 0;
  p.qty = parseInt(document.getElementById('e-qty-i').value) || 0;

  save(); refresh(); closeModal();
  toast('Updated successfully!');
}

function closeModal() { document.getElementById('edit-modal').classList.remove('open'); }

function deleteProduct() {
  if (!confirm('Delete this product?')) return;
  products = products.filter(p => p.id !== editingId);
  save(); refresh(); closeModal();
  toast('Product deleted', false);
}

// Init
refresh();
