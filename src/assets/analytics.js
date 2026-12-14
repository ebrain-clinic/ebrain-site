(() => {
  if (!['ebrain.clinic', 'www.ebrain.clinic'].includes(location.hostname)) return;

  const key = 'ebrain-consentimento-estatisticas';
  let loaded = false;
  const readChoice = () => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const loadAnalytics = () => {
    if (loaded) return;
    loaded = true;
    window['ga-disable-G-22KBFWMSNF'] = false;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-22KBFWMSNF');
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-22KBFWMSNF';
    document.head.append(script);
  };
  const panel = document.createElement('section');
  panel.className = 'cookie-consent';
  panel.setAttribute('aria-label', 'Preferências de cookies');
  panel.innerHTML = '<p>Usamos cookies de estatísticas para entender como o site é utilizado. <a href="/politica-de-cookies-br/">Política de cookies</a>.</p><div><button type="button" data-choice="yes">Aceitar estatísticas</button> <button type="button" data-choice="no">Recusar estatísticas</button></div>';
  panel.hidden = true;
  document.body.append(panel);
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'cookie-settings';
  settings.textContent = 'Preferências de cookies';
  settings.addEventListener('click', () => { panel.hidden = false; panel.querySelector('button').focus(); });
  document.querySelector('.footer-bottom')?.append(settings);
  panel.addEventListener('click', event => {
    const choice = event.target.closest('button[data-choice]')?.dataset.choice;
    if (!choice) return;
    try { localStorage.setItem(key, choice); } catch { /* A escolha vale apenas nesta página. */ }
    if (choice === 'yes') loadAnalytics();
    else {
      window['ga-disable-G-22KBFWMSNF'] = true;
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0];
        if (name === '_ga' || name.startsWith('_ga_')) {
          for (const domain of ['', '; domain=.ebrain.clinic']) document.cookie = `${name}=; Max-Age=0; path=/${domain}; SameSite=Lax`;
        }
      }
    }
    panel.hidden = true;
    settings.focus();
  });
  if (readChoice() === 'yes') loadAnalytics();
  else if (readChoice() !== 'no') panel.hidden = false;
})();
