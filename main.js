(() => {
  const pageCopy = {
    en: {
      title: 'SOEX ENGINEERING CO., LIMITED — Engineering & Procurement for Industrial Projects | Hong Kong',
      description: 'SOEX Engineering Co., Limited (Hong Kong) — an international engineering and procurement integrator delivering engineered equipment, steel structures and marine works for oil & gas, LNG, petrochemical, power, mining and marine infrastructure projects worldwide.'
    },
    zh: {
      title: 'SOEX ENGINEERING CO., LIMITED — 重工业项目工程与采购集成商 | 香港',
      description: 'SOEX Engineering Co., Limited（香港）是一家国际工程与采购集成商，为油气、LNG、石化、电力、采矿及海洋基础设施项目交付工程化设备、钢结构与海工产品。'
    }
  };

  function setLang(lang, updateUrl = false) {
    const l = lang === 'zh' ? 'zh' : 'en';
    document.body.classList.remove('en', 'zh');
    document.body.classList.add(l);
    document.documentElement.lang = l === 'zh' ? 'zh-Hans' : 'en';
    document.title = pageCopy[l].title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', pageCopy[l].description);
    document.querySelectorAll('[data-en-text][data-zh-text]').forEach((el) => {
      el.textContent = el.dataset[l + 'Text'];
    });
    document.querySelectorAll('[data-en-placeholder][data-zh-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', el.dataset[l + 'Placeholder']);
    });
    ['en', 'zh'].forEach((code) => {
      const button = document.getElementById('btn-' + code);
      if (!button) return;
      const active = code === l;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const languagePath = l === 'zh' ? '/zh/' : '/';
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', 'https://soexeng.com' + languagePath);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', 'https://soexeng.com' + languagePath);
    if (updateUrl) history.replaceState(null, '', languagePath + location.search + location.hash);
  }

  const btnEn = document.getElementById('btn-en');
  const btnZh = document.getElementById('btn-zh');
  if (btnEn) btnEn.addEventListener('click', () => setLang('en', true));
  if (btnZh) btnZh.addEventListener('click', () => setLang('zh', true));
  setLang(location.pathname.startsWith('/zh') ? 'zh' : 'en');

  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  if (burger && menu) {
    burger.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
    menu.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        menu.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Progressive-enhancement reveal: content stays visible if JS is blocked or fails
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && revealEls.length) {
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
    );
    revealEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.1) {
        el.classList.add('in');
      } else {
        io.observe(el);
      }
    });
    // Ensure hash-targeted section (e.g. #contact) is immediately visible
    const revealHashTarget = () => {
      if (!location.hash) return;
      const target = document.querySelector(location.hash);
      if (!target) return;
      target.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
      if (target.classList.contains('reveal')) target.classList.add('in');
    };
    revealHashTarget();
    window.addEventListener('hashchange', revealHashTarget);
  }

  const leadForm = document.getElementById('leadForm');
  if (leadForm) {
    leadForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const form = this;
      const button = form.querySelector('button[type="submit"]');
      const ok = document.getElementById('formOk');
      const error = document.getElementById('formError');
      const progress = document.getElementById('formProgress');
      if (button.disabled || !form.reportValidity()) return;
      ok.style.display = 'none';
      error.hidden = true;
      const data = Object.fromEntries(new FormData(form));
      if (data._honey) return;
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
          signal: controller.signal
        });
        const result = await response.json();
        if (!response.ok || !(result.success === true || result.success === 'true')) {
          throw new Error('Submission rejected');
        }
        ok.style.display = 'block';
        ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        form.reset();
      } catch {
        error.textContent = document.body.classList.contains('zh')
          ? '无法确认提交是否成功。您填写的内容已保留。请直接发送邮件至 info@soexeng.com。'
          : 'We could not confirm submission. Your details are still here. Please email info@soexeng.com directly.';
        error.hidden = false;
        error.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } finally {
        clearTimeout(timeout);
        progress.hidden = true;
        button.disabled = false;
        form.removeAttribute('aria-busy');
      }
    });
  }
})();
