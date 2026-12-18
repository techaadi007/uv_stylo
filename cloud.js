(() => {
  'use strict';
  const URL = 'https://qyxtuwqximarkylzugsx.supabase.co';
  const KEY = 'sb_publishable_oJA0YZdlrZ_opKIzZS_iVQ_ApVPpEdj';
  const ANON_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5eHR1d3F4aW1hcmt5bHp1Z3N4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NTM2MzMsImV4cCI6MjExMTUyOTYzM30.mwVPH-WcbeseET41kAyLesCK5BwHAwLhCszP7l_cBSE';
  const SESSION_KEY = 'uvstylo_cloud_session_v1';
  const OWNER_EMAIL = 'uvstylowholesale@gmail.com';
  let session = readSession();
  const callbackParams = new URLSearchParams(location.hash.slice(1));
  if (callbackParams.get('access_token')) {
    session = {access_token:callbackParams.get('access_token'), refresh_token:callbackParams.get('refresh_token'), expires_at:Date.now()/1000 + Number(callbackParams.get('expires_in') || 3600)};
    saveSession(session);
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }

  function readSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; } }
  function saveSession(value) { if (value && !value.expires_at) value.expires_at = Date.now()/1000 + Number(value.expires_in || 3600); session = value; try { value ? localStorage.setItem(SESSION_KEY, JSON.stringify(value)) : localStorage.removeItem(SESSION_KEY); } catch {} }
  function headers(token = ANON_JWT) { return { apikey: KEY, Authorization: `Bearer ${token}` }; }
  async function authRequest(path, body) {
    const response = await fetch(`${URL}/auth/v1/${path}`, {method:'POST', headers:{...headers(), 'Content-Type':'application/json'}, body:JSON.stringify(body)});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.msg || data.message || data.error_description || 'Could not complete sign-in.');
    if (data.access_token) saveSession(data);
    return data;
  }
  async function getSession() {
    if (!session?.access_token) return null;
    if (session.expires_at && Date.now() < session.expires_at * 1000 - 60000) {
      if (!session.user) {
        const response = await fetch(`${URL}/auth/v1/user`, {headers:headers(session.access_token)});
        if (response.ok) { session.user = await response.json(); saveSession(session); }
      }
      return session;
    }
    if (!session.refresh_token) { saveSession(null); return null; }
    try {
      const response = await fetch(`${URL}/auth/v1/token?grant_type=refresh_token`, {method:'POST', headers:{...headers(), 'Content-Type':'application/json'}, body:JSON.stringify({refresh_token:session.refresh_token})});
      const data = await response.json(); if (!response.ok) throw new Error('Session expired. Please sign in again.');
      saveSession(data); return data;
    } catch { saveSession(null); return null; }
  }
  async function signIn(email, password) {
    if (email.trim().toLowerCase() !== OWNER_EMAIL) throw new Error(`Use the owner email ${OWNER_EMAIL}.`);
    return authRequest('token?grant_type=password', {email:email.trim(), password});
  }
  async function signUp(email, password) {
    if (email.trim().toLowerCase() !== OWNER_EMAIL) throw new Error(`Owner account setup is limited to ${OWNER_EMAIL}.`);
    return authRequest('signup', {email:email.trim(), password});
  }
  async function signOut() {
    const current = await getSession();
    if (current?.access_token) await fetch(`${URL}/auth/v1/logout`, {method:'POST', headers:headers(current.access_token)}).catch(() => {});
    saveSession(null);
  }
  async function request(path, options = {}) {
    const current = options.auth ? await getSession() : null;
    if (options.auth && !current?.access_token) throw new Error('Your session expired. Please sign in again.');
    const response = await fetch(`${URL}${path}`, { ...options, signal:options.signal || AbortSignal.timeout(options.auth ? 15000 : 4500), headers:{...headers(current?.access_token || ANON_JWT), ...(options.headers || {})} });
    const text = await response.text();
    if (!response.ok) { let message = text; try { const parsed = JSON.parse(text); message = parsed.message || parsed.msg || parsed.error || text; } catch {} throw new Error(message || `Request failed (${response.status}).`); }
    return text ? JSON.parse(text) : null;
  }
  async function loadCatalog() {
    const rows = await request('/rest/v1/catalog_state?select=id,categories,products,settings,updated_at&id=eq.main');
    return rows?.[0] || null;
  }
  async function recordVisit(visit) {
    return request('/rest/v1/site_visits', {method:'POST', headers:{'Content-Type':'application/json', Prefer:'return=minimal'}, body:JSON.stringify(visit)});
  }
  async function loadVisits() {
    return request('/rest/v1/site_visits?select=visited_at,visitor_id,page_path,referrer_host,device_type,browser,city,country_region,country_code&order=visited_at.desc&limit=500', {auth:true});
  }
  async function saveCatalog(state) {
    const current = await getSession();
    if (!current?.user?.email || current.user.email.toLowerCase() !== OWNER_EMAIL) throw new Error('Sign in with the owner account to publish changes.');
    const row = {id:'main', categories:state.categories, products:state.products, settings:state.settings, updated_at:new Date().toISOString()};
    let rows;
    try {
      rows = await request('/rest/v1/catalog_state?id=eq.main', {method:'PATCH', auth:true, headers:{'Content-Type':'application/json', Prefer:'return=representation'}, body:JSON.stringify({...row, id:undefined})});
    } catch (error) { throw error; }
    if (!rows?.length) rows = await request('/rest/v1/catalog_state', {method:'POST', auth:true, headers:{'Content-Type':'application/json', Prefer:'return=representation'}, body:JSON.stringify(row)});
    return rows?.[0] || row;
  }
  async function uploadImage(dataUrl, folder = 'catalog') {
    if (!dataUrl?.startsWith('data:image/')) return dataUrl;
    const current = await getSession(); if (!current?.access_token) throw new Error('Sign in again before uploading photos.');
    const response = await fetch(dataUrl); const blob = await response.blob();
    const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/gif' ? 'gif' : blob.type === 'image/jpeg' ? 'jpg' : 'webp';
    const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const upload = await fetch(`${URL}/storage/v1/object/uv-stylo-media/${path}`, {method:'POST', headers:{...headers(current.access_token), 'Content-Type':blob.type, 'x-upsert':'false'}, body:blob});
    if (!upload.ok) { const error = await upload.json().catch(() => ({})); throw new Error(error.message || 'Photo upload failed. Please try a smaller image.'); }
    return `${URL}/storage/v1/object/public/uv-stylo-media/${path}`;
  }
  async function loadPublicIntoLocalStorage() {
    try {
      const state = await loadCatalog(); if (!state) return null;
      localStorage.setItem('uvstylo_admin_products', JSON.stringify(state.products || []));
      localStorage.setItem('uvstylo_admin_settings', JSON.stringify(state.settings || {}));
      localStorage.setItem('uvstylo_catalog_categories', JSON.stringify(state.categories || []));
      return state;
    } catch { return null; }
  }
  window.UVStyloCloud = { ownerEmail:OWNER_EMAIL, getSession, signIn, signUp, signOut, loadCatalog, saveCatalog, recordVisit, loadVisits, uploadImage, loadPublicIntoLocalStorage };
})();
