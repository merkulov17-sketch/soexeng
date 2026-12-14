(() => {
  const form = document.getElementById('steelPackageForm');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const progress = document.getElementById('packageProgress');
  const success = document.getElementById('packageSuccess');
  const error = document.getElementById('packageError');
  const isZh = (document.documentElement.lang || '').toLowerCase().startsWith('zh');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return;
    success.hidden = true;
    error.hidden = true;
    data.language = isZh ? 'zh' : 'en';
    data._url = window.location.origin + window.location.pathname;
    button.disabled = true;
    progress.hidden = false;
    form.setAttribute('aria-busy', 'true');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch('/api/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !(result.success === true || result.success === 'true')) {
        throw new Error('Submission rejected');
      }
      const refSuffix = result.reference ? ' (' + result.reference + ')' : '';
      success.textContent = isZh
        ? '询价已提交' + refSuffix + '，我们的团队将通过邮件回复。'
        : 'Your enquiry has been submitted' + refSuffix + '. Our team will respond by email.';
      form.reset();
      success.hidden = false;
      success.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch {
      error.hidden = false;
      error.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } finally {
      clearTimeout(timeout);
      button.disabled = false;
      progress.hidden = true;
      form.removeAttribute('aria-busy');
    }
  });
})();
