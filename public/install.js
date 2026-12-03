(() => {
  let pendingPrompt = null;
  let installed = false;
  const display = matchMedia('(display-mode: standalone)');
  const standalone = () => installed || display.matches || navigator.standalone === true;
  const update = () => window.dispatchEvent(new Event('makeover-install-change'));
  window.makeoverInstall = {
    isInstalled: standalone,
    async install() {
      if (standalone()) return;
      if (pendingPrompt) {
        const prompt = pendingPrompt;
        pendingPrompt = null;
        try { await prompt.prompt(); await prompt.userChoice; return; } catch (error) { console.warn('Install prompt unavailable', error); }
      }
      const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      alert(ios ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open Chrome or Edge browser menu and choose Install app, Add to Home screen, or Apps > Install this site as an app.');
    }
  };
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); pendingPrompt = event; update(); });
  window.addEventListener('appinstalled', () => { installed = true; pendingPrompt = null; update(); });
  if (display.addEventListener) display.addEventListener('change', update); else if (display.addListener) display.addListener(update);
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(console.error);
  update();
})();
