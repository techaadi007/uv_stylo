(() => {
  'use strict';
  const PRODUCTS_KEY = 'uvstylo_admin_products';
  const SETTINGS_KEY = 'uvstylo_admin_settings';
  const DEFAULTS = {
    businessName: 'UV STYLO', ownerWhatsapp: '918683827145',
    phone: '8683827145', phoneAlt: '8287685116',
    address: 'UV Stylo, 4/72, KDS Plaza, Shop No. 1, Victoria Gali, Karol Bagh - 110005',
    facebookUrl: 'https://www.facebook.com/share/1ETdHybrf8/?mibextid=wwXIfr',
    instagramUrl: 'https://www.instagram.com/uv_stylo1?cnvx=MTZreWR4M2tlZm5yNQ%3D%3D&utm_source=qr',
    youtubeUrl: 'https://youtube.com/@uvstylo?si=yfDH8kzzRiBBDNd9', collections: {}, heroImages: []
  };
  const HERO_TITLES = ['Ambrane 4-in-1 accessories', 'boAt Nirvana audio', 'UV Stylo wireless audio', 'Portronics Adapto charger', 'Zebronics Thump 805 speaker', 'vivo TWS 3e earbuds', 'OnePlus Nord Buds 4', 'realme Buds Air8 Pro', 'Fire TV Stick HD', 'Portronics See More. Tell More.'];
  const ALL_PRODUCT_TYPES = ['Earbuds & buds','Earphones','Neckbands','Headphones','Smartwatches','Trimmers','Speakers & soundbars','Power banks','Chargers & adapters','Car chargers','Data cables','Microphones','Gimbals','Tripods','Phone holders','Mice','Keyboards','Streaming devices','Pen drives','Other accessories'];
  const CATEGORY_PRODUCT_TYPES = {original:ALL_PRODUCT_TYPES,copy:ALL_PRODUCT_TYPES,imported:ALL_PRODUCT_TYPES,original_chargers:['Chargers & adapters','Car chargers','Data cables'],copy_chargers:['Chargers & adapters','Car chargers','Data cables'],original_cables:['Data cables'],copy_cables:['Data cables'],watches:['Smartwatches'],speakers:['Speakers & soundbars'],digitek:['Microphones','Gimbals','Tripods','Phone holders','Mice','Other accessories'],portronics:['Earbuds & buds','Earphones','Neckbands','Headphones','Smartwatches','Trimmers','Speakers & soundbars','Power banks','Chargers & adapters','Data cables','Microphones','Gimbals','Tripods','Phone holders','Mice','Keyboards','Other accessories']};
  const DEFAULT_HERO_IMAGES = ['assets/collections/original-chargers.png','assets/collections/original.svg','assets/collections/original.svg','assets/collections/original-chargers.svg','assets/collections/imported.png','assets/collections/original.svg','assets/collections/original.svg','assets/collections/original.svg','assets/products/original-251.jpg','assets/collections/original.svg'];
  const $ = id => document.getElementById(id);
  const safeRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { toast('Storage is full. Export a backup and use smaller photos.'); return false; } };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = value => '₹' + Number(value || 0).toLocaleString('en-IN');
  const initialSettings = {...DEFAULTS, ...safeRead(SETTINGS_KEY, {})};
  let catalog = {categories: [], products: []}, products = [], settings = initialSettings;
  let visibleLimit = 120, photoDraft = '', removedProducts = [], cloudReady = false, authMode = 'signin', publishQueue = Promise.resolve(), visitsData = null, visitsLoading = null;

  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600); }
  function categoryName(id) { return settings.collections?.[id]?.title || catalog.categories.find(category => category.id === id)?.title || id || 'Unassigned'; }
  function normalizeProducts(source) {
    const stored = (safeRead(PRODUCTS_KEY, []) || []).filter(item => item?.id); removedProducts = stored.filter(item => item.deleted);
    const edits = new Map(stored.map(item => [item.id, item]));
    return source.map(item => ({...item, ...(edits.get(item.id) || {})})).filter(item => !item.deleted)
      .concat([...edits.values()].filter(item => !source.some(base => base.id === item.id) && !item.deleted));
  }
  function publishCloud() {
    if (!cloudReady) return;
    publishQueue = publishQueue.catch(() => {}).then(async () => {
      const hostImage = async value => typeof value === 'string' && value.startsWith('data:image/') ? window.UVStyloCloud.uploadImage(value, 'catalog') : value;
      for (const product of products) product.img = await hostImage(product.img);
      for (const product of removedProducts) product.img = await hostImage(product.img);
      if (settings.logo) settings.logo = await hostImage(settings.logo);
      settings.heroImages = await Promise.all((settings.heroImages || []).map(hostImage));
      for (const [id, collection] of Object.entries(settings.collections || {})) if (collection.coverImage) settings.collections[id].coverImage = await hostImage(collection.coverImage);
      safeWrite(PRODUCTS_KEY, [...products, ...removedProducts]); safeWrite(SETTINGS_KEY, settings);
      await window.UVStyloCloud.saveCatalog({categories:catalog.categories, products:[...products, ...removedProducts], settings});
      toast('Changes published to the live catalog');
    }).catch(error => toast(`Could not publish: ${error.message}`));
  }
  function persistProducts() { if (safeWrite(PRODUCTS_KEY, [...products, ...removedProducts])) { $('statProducts').textContent = products.length.toLocaleString('en-IN'); $('productNavCount').textContent = products.length.toLocaleString('en-IN'); publishCloud(); return true; } return false; }
  function persistSettings() { const saved = safeWrite(SETTINGS_KEY, settings); if (saved) publishCloud(); return saved; }
  function fillCategorySelects() {
    const options = catalog.categories.map(c => `<option value="${escape(c.id)}">${escape(c.title)}</option>`).join('');
    $('categoryFilter').insertAdjacentHTML('beforeend', options);
    $('editCategory').innerHTML = options;
  }
  function fillProductTypeSelect(selected = '') {
    const options = CATEGORY_PRODUCT_TYPES[$('editCategory').value] || ALL_PRODUCT_TYPES;
    $('editSubcategory').innerHTML = `<option value="">Auto-detect from name/model</option>${options.map(type => `<option value="${escape(type)}">${escape(type)}</option>`).join('')}`;
    if (selected && !options.includes(selected)) $('editSubcategory').insertAdjacentHTML('beforeend', `<option value="${escape(selected)}">${escape(selected)}</option>`);
    $('editSubcategory').value = selected || '';
  }
  function productRow(product) {
    const image = product.img || 'assets/collections/original.svg';
    const type = product.subcategory ? `<small class="category-type">${escape(product.subcategory)}</small>` : '';
    return `<tr><td><div class="product-cell"><img class="product-thumb" src="${escape(image)}" alt="" loading="lazy" onerror="this.src='assets/collections/original.svg'"><span class="product-info"><b>${escape(product.name)}</b><small>${escape(product.id)} · ${escape(product.model)}</small></span></div></td><td><span class="category-chip">${escape(categoryName(product.category))}</span>${type}</td><td>${Number(product.moq) || 1} pcs</td><td class="price-cell">${money(product.price)}</td><td><span class="status-chip ${product.status === 'STOCK OUT' ? 'off' : ''}">${escape(product.status || 'AVAILABLE')}</span></td><td><button class="edit-row" data-edit="${escape(product.id)}" aria-label="Edit ${escape(product.name)}">✎</button></td></tr>`;
  }
  function renderProducts() {
    const term = $('productSearch').value.trim().toLowerCase(), category = $('categoryFilter').value, status = $('statusFilter').value;
    const filtered = products.filter(item => (!category || item.category === category) && (!status || item.status === status) && (!term || `${item.id} ${item.name} ${item.model} ${categoryName(item.category)}`.toLowerCase().includes(term)));
    const shown = filtered.slice(0, visibleLimit);
    $('productRows').innerHTML = shown.map(productRow).join('') || '<tr><td colspan="6" class="empty-row">No products match that search.</td></tr>';
    $('resultsCount').textContent = `${filtered.length.toLocaleString('en-IN')} items`;
    $('tableRange').textContent = filtered.length ? `Showing ${shown.length} of ${filtered.length.toLocaleString('en-IN')} products` : 'No products to show';
    $('showMore').hidden = shown.length >= filtered.length;
    $('productRows').querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => openProduct(button.dataset.edit)));
  }
  function openProduct(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;
    $('dialogTitle').textContent = product.id.startsWith('custom-') ? 'Add product' : 'Edit product';
    $('editId').value = product.id; $('editName').value = product.name || ''; $('editModel').value = product.model || '';
    $('editCategory').value = product.category || catalog.categories[0]?.id || '';
    fillProductTypeSelect(product.subcategory || '');
    $('editMoq').value = product.moq || 1; $('editPrice').value = Number(product.price || 0);
    $('editStatus').value = product.status || 'AVAILABLE'; $('editPhotoUrl').value = product.img || '';
    photoDraft = product.img || '';
    $('editPhotoPreview').src = photoDraft || 'assets/collections/original.svg';
    $('deleteProduct').hidden = product.id.startsWith('custom-');
    $('productDialog').showModal();
  }
  async function imageData(file, maxSide = 1200) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
    const source = await createImageBitmap(file);
    const ratio = Math.min(1, maxSide / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(source.width * ratio)); canvas.height = Math.max(1, Math.round(source.height * ratio));
    const context = canvas.getContext('2d', {alpha: true}); context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(source, 0, 0, canvas.width, canvas.height); source.close?.();
    return canvas.toDataURL('image/webp', .82);
  }
  async function previewUpload(input, preview, callback, maxSide) {
    const file = input.files?.[0]; if (!file) return;
    try { const data = await imageData(file, maxSide); const publicUrl = await window.UVStyloCloud.uploadImage(data, 'catalog'); preview.src = publicUrl; callback(publicUrl); toast('Photo uploaded and ready to publish'); }
    catch (error) { toast(error.message || 'Could not read that image.'); }
    input.value = '';
  }
  function renderCollections() {
    $('collectionGrid').innerHTML = catalog.categories.map(category => {
      const custom = settings.collections?.[category.id] || {}, title = custom.title || category.title, cover = custom.coverImage || DEFAULT_HERO_IMAGES[0] || '';
      const categoryCover = custom.coverImage || collectionCover(category.id);
      return `<article class="collection-card" data-collection="${escape(category.id)}"><div class="collection-preview"><img class="collection-image" src="${escape(categoryCover)}" alt="" loading="lazy"><span class="collection-title">${escape(custom.label || category.label)}</span></div><div class="collection-fields"><label>Display label<input data-field="label" value="${escape(custom.label || category.label)}" maxlength="50"></label><label>Section title<input data-field="title" value="${escape(title)}" maxlength="60"></label><label class="upload-inline">Replace cover image<input data-field="cover" type="file" accept="image/*"></label></div></article>`;
    }).join('');
    $('collectionGrid').querySelectorAll('.collection-card').forEach(card => {
      card.querySelector('[data-field="cover"]').addEventListener('change', event => previewUpload(event.target, card.querySelector('.collection-image'), data => { const current = settings.collections[card.dataset.collection] || {}; settings.collections[card.dataset.collection] = {...current, coverImage: data}; }, 1000));
      card.querySelectorAll('[data-field="label"],[data-field="title"]').forEach(input => input.addEventListener('input', () => { const current = settings.collections[card.dataset.collection] || {}; settings.collections[card.dataset.collection] = {...current, [input.dataset.field]: input.value}; card.querySelector('.collection-title').textContent = settings.collections[card.dataset.collection].label || card.querySelector('[data-field="label"]').value; }));
    });
  }
  function collectionCover(id) {
    const map = {copy:'copy-items.svg', imported:'imported-photo.svg', original:'original-items-photo.svg', watches:'watches.svg', original_chargers:'original-chargers.svg', original_cables:'original-cables.svg', copy_chargers:'copy-chargers.svg', copy_cables:'copy-cables.svg', speakers:'speakers.svg', digitek:'digitek.svg', portronics:'portronics.svg'};
    return `assets/collections/${map[id] || 'original.svg'}`;
  }
  function renderHero() {
    $('heroGrid').innerHTML = HERO_TITLES.map((title, index) => {
      const src = settings.heroImages?.[index] || DEFAULT_HERO_IMAGES[index];
      return `<article class="hero-card" data-slide="${index}"><div class="hero-preview"><img src="${escape(src)}" alt="${escape(title)}"></div><div class="hero-caption"><b>${escape(title)}</b><small>Slide ${String(index + 1).padStart(2, '0')}</small></div><label class="hero-file">Replace with image<input type="file" data-hero-upload="${index}" accept="image/*"></label>${settings.heroImages?.[index] ? `<button class="text-action" data-reset-hero="${index}" type="button">Restore original fallback</button>` : ''}</article>`;
    }).join('');
    $('heroGrid').querySelectorAll('[data-hero-upload]').forEach(input => input.addEventListener('change', event => previewUpload(event.target, event.target.closest('.hero-card').querySelector('img'), data => { settings.heroImages[indexOf(event.target)] = data; }, 1500)));
    $('heroGrid').querySelectorAll('[data-reset-hero]').forEach(button => button.addEventListener('click', () => { settings.heroImages[button.dataset.resetHero] = ''; renderHero(); }));
  }
  function indexOf(input) { return Number(input.dataset.heroUpload); }
  function loadSettingsForm() {
    $('storeName').value = settings.businessName || DEFAULTS.businessName;
    $('ownerWhatsapp').value = settings.ownerWhatsapp || DEFAULTS.ownerWhatsapp;
    $('storePhone').value = settings.phone || DEFAULTS.phone; $('storePhoneAlt').value = settings.phoneAlt || DEFAULTS.phoneAlt;
    $('storeAddress').value = settings.address || DEFAULTS.address;
    $('facebookUrl').value = settings.facebookUrl || DEFAULTS.facebookUrl; $('instagramUrl').value = settings.instagramUrl || DEFAULTS.instagramUrl; $('youtubeUrl').value = settings.youtubeUrl || DEFAULTS.youtubeUrl;
    $('logoPreview').src = settings.logo || 'assets/uv-stylo-logo.png';
  }
  function collectSettings() {
    settings = {...settings,
      businessName: $('storeName').value.trim() || DEFAULTS.businessName,
      ownerWhatsapp: $('ownerWhatsapp').value.replace(/\D/g, ''), phone: $('storePhone').value.replace(/\D/g, ''), phoneAlt: $('storePhoneAlt').value.replace(/\D/g, ''),
      address: $('storeAddress').value.trim(), facebookUrl: $('facebookUrl').value.trim(), instagramUrl: $('instagramUrl').value.trim(), youtubeUrl: $('youtubeUrl').value.trim()
    };
  }
  function showView(name) {
    document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view.id === `view-${name}`));
    document.querySelectorAll('.side-link').forEach(link => link.classList.toggle('active', link.dataset.view === name));
    $('pageTitle').textContent = ({overview:'Overview',products:'Products',collections:'Collections',store:'Store details',hero:'Hero media',visitors:'Site visitors'})[name] || 'Overview';
    if (name === 'products') renderProducts();
    if (name === 'collections') renderCollections();
    if (name === 'hero') renderHero();
    if (name === 'visitors') loadVisits();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }
  function renderVisits() {
    if (!Array.isArray(visitsData)) return;
    const rows = visitsData;
    const unique = new Set(rows.map(row => row.visitor_id).filter(Boolean));
    const locations = new Set(rows.map(row => [row.city, row.country_region, row.country_code].filter(Boolean).join(', ')).filter(Boolean));
    const sources = new Set(rows.map(row => row.referrer_host).filter(Boolean));
    $('visitCount').textContent = rows.length.toLocaleString('en-IN');
    $('visitorCount').textContent = unique.size.toLocaleString('en-IN');
    $('locationCount').textContent = locations.size.toLocaleString('en-IN');
    $('sourceCount').textContent = sources.size.toLocaleString('en-IN');
    $('visitsUpdated').textContent = `Updated ${new Date().toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'})}`;
    $('visitRows').innerHTML = rows.map(row => {
      const date = new Date(row.visited_at);
      const when = Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN', {dateStyle:'medium', timeStyle:'short'});
      const place = [row.city, row.country_region, row.country_code].filter(Boolean).join(', ') || 'Unavailable';
      const visitor = String(row.visitor_id || 'unknown').replace(/-/g, '').slice(0, 8).toUpperCase();
      return `<tr><td>Visitor ${escape(visitor)}</td><td>${escape(when)}</td><td><span class="visitor-page" title="${escape(row.page_path || '/')}">${escape(row.page_path || '/')}</span></td><td>${escape(place)}</td><td>${escape(row.referrer_host || 'Direct')}</td><td>${escape([row.device_type, row.browser].filter(Boolean).join(' · ') || 'Unknown')}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="empty-row">No consent-enabled visits have been recorded yet.</td></tr>';
    $('visitsFootnote').textContent = rows.length === 500 ? 'Showing the latest 500 visits. Export now to keep a local copy.' : `${rows.length.toLocaleString('en-IN')} recent consent-enabled sessions shown.`;
  }
  async function loadVisits(force = false) {
    if (visitsLoading) return visitsLoading;
    if (visitsData && !force) { renderVisits(); return; }
    $('visitRows').innerHTML = '<tr><td colspan="6" class="empty-row">Loading visit records…</td></tr>';
    visitsLoading = window.UVStyloCloud.loadVisits().then(rows => { visitsData = rows || []; renderVisits(); }).catch(error => {
      $('visitRows').innerHTML = `<tr><td colspan="6" class="empty-row">Could not load visits: ${escape(error.message || 'Please try again.')}</td></tr>`;
      $('visitsUpdated').textContent = 'Not available';
    }).finally(() => { visitsLoading = null; });
    return visitsLoading;
  }
  function exportVisits() {
    if (!Array.isArray(visitsData) || !visitsData.length) { toast('There are no visit records to export.'); return; }
    const columns = ['visited_at','visitor_id','page_path','referrer_host','device_type','browser','city','country_region','country_code'];
    const cell = value => { let safe = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""'); if (/^[=+\-@]/.test(safe)) safe = `'${safe}`; return `"${safe}"`; };
    const csv = [columns.map(cell).join(','), ...visitsData.map(row => columns.map(key => cell(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'})); const link = document.createElement('a');
    link.href = url; link.download = `uv-stylo-visits-${new Date().toISOString().slice(0,10)}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  function exportBackup() {
    const payload = {format:'uv-stylo-store-backup', version:1, exportedAt:new Date().toISOString(), products:[...products,...removedProducts], settings};
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = `uv-stylo-backup-${new Date().toISOString().slice(0,10)}.json`; link.click(); URL.revokeObjectURL(url); toast('Store backup downloaded');
  }
  async function importBackup(file) {
    try { const data = JSON.parse(await file.text()); if (data.format !== 'uv-stylo-store-backup' || !Array.isArray(data.products) || !data.settings) throw new Error('This is not a UV Stylo backup file.');
      removedProducts = data.products.filter(item => item.deleted); products = data.products.filter(item => !item.deleted); settings = {...DEFAULTS, ...data.settings}; safeWrite(PRODUCTS_KEY,[...products,...removedProducts]); safeWrite(SETTINGS_KEY,settings); publishCloud(); loadSettingsForm(); renderProducts(); renderCollections(); renderHero(); toast('Backup imported and publishing');
    } catch (error) { toast(error.message || 'Could not import this backup.'); }
  }

  async function init() {
    try { catalog = await (await fetch('assets/catalog.json', {cache:'no-store'})).json(); }
    catch { document.body.innerHTML = '<main style="max-width:600px;margin:12vh auto;padding:24px;color:#f5f5f5;font:16px DM Sans,Arial"><h1>Open the owner studio from the live website</h1><p>The catalog file could not be loaded. Open <b>admin.html</b> from the website host or run the project through a local web server.</p><a href="index.html" style="color:#f0d982">Return to catalog</a></main>'; return; }
    try {
      const shared = await window.UVStyloCloud.loadCatalog();
      if (shared) { catalog.categories = shared.categories || catalog.categories; products = (shared.products || []).filter(item => !item.deleted); removedProducts = (shared.products || []).filter(item => item.deleted); settings = {...DEFAULTS, ...(shared.settings || {})}; }
      else products = normalizeProducts(catalog.products);
    } catch (error) { $('authMessage').textContent = `Catalog connection issue: ${error.message}`; products = normalizeProducts(catalog.products); }
    settings.collections ||= {}; settings.heroImages ||= []; cloudReady = true;
    $('statProducts').textContent = products.length.toLocaleString('en-IN'); $('productNavCount').textContent = products.length.toLocaleString('en-IN'); $('statCollections').textContent = catalog.categories.length;
    fillCategorySelects(); loadSettingsForm(); renderProducts();
    document.querySelectorAll('.side-link').forEach(link => link.addEventListener('click', () => showView(link.dataset.view)));
    $('refreshVisits').addEventListener('click', () => loadVisits(true)); $('exportVisits').addEventListener('click', exportVisits);
    document.querySelectorAll('[data-open-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.openView)));
    $('productSearch').addEventListener('input', () => { visibleLimit = 120; renderProducts(); }); $('categoryFilter').addEventListener('change', renderProducts); $('statusFilter').addEventListener('change', renderProducts);
    $('showMore').addEventListener('click', () => { visibleLimit += 120; renderProducts(); });
    $('newProduct').addEventListener('click', () => { const id = `custom-${Date.now()}`; products.unshift({id,category:catalog.categories[0]?.id||'copy',name:'',model:'',moq:1,price:0,status:'AVAILABLE',img:'',deleted:false}); openProduct(id); });
    const closeEditor = () => { const product=products.find(item=>item.id===$('editId').value); if(product?.id.startsWith('custom-')&&!product.name) products=products.filter(item=>item.id!==product.id); $('productDialog').close(); renderProducts(); };
    $('closeDialog').addEventListener('click', closeEditor); $('cancelDialog').addEventListener('click', closeEditor);
    $('editPhotoUrl').addEventListener('input', () => { photoDraft = $('editPhotoUrl').value.trim(); $('editPhotoPreview').src = photoDraft || 'assets/collections/original.svg'; });
    $('editPhotoFile').addEventListener('change', event => previewUpload(event.target, $('editPhotoPreview'), data => { photoDraft = data; $('editPhotoUrl').value = ''; }, 1200));
    $('editCategory').addEventListener('change', () => fillProductTypeSelect());
    $('productForm').addEventListener('submit', event => { event.preventDefault(); const product = products.find(item => item.id === $('editId').value); if (!product) return; Object.assign(product,{name:$('editName').value.trim(),model:$('editModel').value.trim(),category:$('editCategory').value,subcategory:$('editSubcategory').value,moq:Math.max(1,Number($('editMoq').value)),price:Math.max(0,Number($('editPrice').value)),status:$('editStatus').value,img:photoDraft||$('editPhotoUrl').value.trim(),deleted:false}); if (persistProducts()) { $('productDialog').close(); renderProducts(); toast('Product saved and shared'); } });
    $('deleteProduct').addEventListener('click', () => { const product=products.find(item=>item.id===$('editId').value); if (!product || !confirm(`Remove “${product.name}” from the live catalog?`)) return; removedProducts.push({...product,deleted:true}); products=products.filter(item=>item.id!==product.id); persistProducts(); $('productDialog').close(); renderProducts(); toast('Product removed from live catalog'); });
    $('saveCollections').addEventListener('click', () => { persistSettings(); toast('Collection edits saved and shared'); });
    $('saveStore').addEventListener('click', () => { collectSettings(); if (!settings.ownerWhatsapp || !settings.address) { toast('WhatsApp and store address are required.'); return; } if (persistSettings()) toast('Store details saved and shared'); });
    $('logoFile').addEventListener('change', event => previewUpload(event.target, $('logoPreview'), data => { settings.logo=data; }, 1000));
    $('saveHero').addEventListener('click', () => { persistSettings(); toast('Hero images saved and shared'); });
    $('exportBtn').addEventListener('click', exportBackup); $('importBtn').addEventListener('click', () => $('importFile').click());
    $('importFile').addEventListener('change', event => { if (event.target.files?.[0]) importBackup(event.target.files[0]); event.target.value=''; });
  }
  async function enterOwnerStudio(session) {
    if (!session) return;
    if (!session?.user?.email || session.user.email.toLowerCase() !== window.UVStyloCloud.ownerEmail) { $('authMessage').textContent = `Access is limited to ${window.UVStyloCloud.ownerEmail}.`; await window.UVStyloCloud.signOut(); return; }
    document.body.classList.add('owner-ready'); $('authGate').hidden = true; $('authMessage').textContent = ''; await init();
  }
  $('authForm').addEventListener('submit', async event => {
    event.preventDefault(); const card = event.currentTarget; card.setAttribute('aria-busy','true'); $('authMessage').textContent = '';
    try {
      const email = $('authEmail').value.trim(), password = $('authPassword').value;
      if (authMode === 'signup') {
        const result = await window.UVStyloCloud.signUp(email, password);
        if (result.access_token) await enterOwnerStudio(await window.UVStyloCloud.getSession());
        else $('authMessage').textContent = 'Check your email for the confirmation link, then return here and sign in.';
      } else await enterOwnerStudio(await window.UVStyloCloud.signIn(email, password));
    } catch (error) { $('authMessage').textContent = error.message || 'Could not complete sign-in.'; }
    finally { card.removeAttribute('aria-busy'); }
  });
  $('authSwitch').addEventListener('click', () => {
    authMode = authMode === 'signin' ? 'signup' : 'signin';
    $('authTitle').textContent = authMode === 'signup' ? 'Create owner account' : 'Owner sign in';
    $('authDescription').textContent = authMode === 'signup' ? 'Create a new secure password for the UV Stylo owner account. Do not reuse a password shared in chat.' : 'Sign in to manage products, pricing, photos and store details.';
    $('authPassword').autocomplete = authMode === 'signup' ? 'new-password' : 'current-password';
    $('authSubmit').textContent = authMode === 'signup' ? 'Create secure account' : 'Sign in securely';
    $('authSwitch').textContent = authMode === 'signup' ? 'Already set up? Sign in' : 'First time? Create the owner account';
    $('authMessage').textContent = '';
  });
  $('signOutBtn').addEventListener('click', async () => { await window.UVStyloCloud.signOut(); document.body.classList.remove('owner-ready'); $('authGate').hidden = false; });
  window.UVStyloCloud.getSession().then(enterOwnerStudio).catch(() => {});
})();
