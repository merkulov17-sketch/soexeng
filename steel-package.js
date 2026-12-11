(() => {
  const form = document.getElementById('steelPackageForm');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const progress = document.getElementById('packageProgress');
  const success = document.getElementById('packageSuccess');
  const error = document.getElementById('packageError');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return;
    success.hidden = true;
    error.hidden = true;
    data._replyto = data.email;
    data._url = window.location.origin + window.location.pathname;
    button.disabled = true;
    progress.hidden = false;
    form.setAttribute('aria-busy', 'true');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch('https://formsubmit.co/ajax/info@soexeng.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !(result.success === true || result.success === 'true')) {
        throw new Error('Submission rejected');
      }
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
