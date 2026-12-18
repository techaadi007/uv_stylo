(() => {
  'use strict';
  const CONSENT_KEY = 'uvstylo_visitor_analytics_consent_v1';
  const VISITOR_KEY = 'uvstylo_visitor_analytics_id_v1';
  const SESSION_KEY = 'uvstylo_visitor_analytics_session_v1';
  const banner = document.getElementById('analyticsConsent');
  const accept = document.getElementById('allowAnalytics');
  const decline = document.getElementById('denyAnalytics');
  if (!banner || !accept || !decline) return;

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const values = new Uint8Array(16); crypto.getRandomValues(values);
    values[6] = (values[6] & 15) | 64; values[8] = (values[8] & 63) | 128;
    return [...values].map((value, index) => `${[4, 6, 8, 10].includes(index) ? '-' : ''}${value.toString(16).padStart(2, '0')}`).join('');
  }
  function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } }
  function hideBanner() { banner.hidden = true; }
  function showBanner(focus = false) { banner.hidden = false; if (focus) accept.focus(); }
  function browserName() {
    const ua = navigator.userAgent || '';
    if (/Edg\//.test(ua)) return 'Edge';
    if (/OPR\//.test(ua)) return 'Opera';
    if (/SamsungBrowser\//.test(ua)) return 'Samsung Internet';
    if (/Firefox\//.test(ua)) return 'Firefox';
    if (/Chrome\//.test(ua)) return 'Chrome';
    if (/Safari\//.test(ua)) return 'Safari';
    return 'Unknown';
  }
  function deviceType() {
    const ua = navigator.userAgent || '';
    if (/iPad|Tablet|Tab\b/i.test(ua) || (navigator.maxTouchPoints > 1 && innerWidth >= 768)) return 'Tablet';
    if (/Mobi|Android|iPhone|iPod/i.test(ua) || innerWidth < 700) return 'Mobile';
    return 'Desktop';
  }
  function getSessionId() {
    try {
      let record = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (!record || record.visitorId !== localStorage.getItem(VISITOR_KEY)) {
        record = {id: uuid(), visitorId: localStorage.getItem(VISITOR_KEY)};
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(record));
      }
      return record.id;
    } catch { return uuid(); }
  }
  async function approximateLocation() {
    try {
      const response = await fetch('/api/visitor-location', {headers:{Accept:'application/json'}, cache:'no-store', credentials:'same-origin'});
      if (!response.ok) return {};
      const data = await response.json();
      return {city:data.city || null, country_region:data.countryRegion || null, country_code:data.countryCode || null};
    } catch { return {}; }
  }
  async function recordSession() {
    if (read(CONSENT_KEY) !== 'granted') return;
    const visitorId = read(VISITOR_KEY) || uuid();
    write(VISITOR_KEY, visitorId);
    const sessionId = getSessionId();
    try { if (sessionStorage.getItem(`${SESSION_KEY}:sent`) === sessionId) return; } catch {}
    let referrerHost = null;
    try {
      if (document.referrer) {
        const referrer = new URL(document.referrer);
        if (referrer.hostname !== location.hostname) referrerHost = referrer.hostname.slice(0, 180);
      }
    } catch {}
    const locationData = await approximateLocation();
    const visit = {
      visitor_id:visitorId,
      session_id:sessionId,
      page_path:(location.pathname || '/').slice(0, 180),
      referrer_host:referrerHost,
      device_type:deviceType(),
      browser:browserName(),
      ...locationData
    };
    try {
      if (!window.UVStyloCloud?.recordVisit) return;
      await window.UVStyloCloud.recordVisit(visit);
      try { sessionStorage.setItem(`${SESSION_KEY}:sent`, sessionId); } catch {}
    } catch { /* Analytics should never interrupt the catalog when unavailable. */ }
  }

  let privacyButton = document.getElementById('openPrivacyChoices');
  if (!privacyButton) {
    privacyButton = document.createElement('button');
    privacyButton.type = 'button'; privacyButton.id = 'openPrivacyChoices'; privacyButton.className = 'privacy-settings'; privacyButton.textContent = 'Privacy choices';
    document.querySelector('.footer-bottom')?.append(privacyButton);
  }
  privacyButton?.addEventListener('click', () => showBanner(true));
  accept.addEventListener('click', () => { write(CONSENT_KEY, 'granted'); hideBanner(); recordSession(); });
  decline.addEventListener('click', () => { write(CONSENT_KEY, 'denied'); hideBanner(); });
  if (read(CONSENT_KEY) === 'granted') { hideBanner(); recordSession(); }
  else if (read(CONSENT_KEY) === 'denied') hideBanner();
  else showBanner();
})();
