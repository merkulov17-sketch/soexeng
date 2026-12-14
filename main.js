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
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (!href) return;
      if (l === 'zh') {
        if (/^\/(equipment|structural-steel|steel-fire-protection)(#.*)?$/.test(href)) {
          a.setAttribute('href', '/zh' + href);
        }
      } else {
        if (/^\/zh\/(equipment|structural-steel|steel-fire-protection)(#.*)?$/.test(href)) {
          a.setAttribute('href', href.replace(/^\/zh/, ''));
        }
      }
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

  // Auto-select RFQ package from ?package=... query parameter
  const packageSelect = document.getElementById('rfq-package');
  if (packageSelect) {
    const param = (new URLSearchParams(location.search).get('package') || '').toLowerCase();
    const indexByKey = {
      equipment: 0,
      vessels: 0,
      flare: 1,
      furnaces: 1,
      modules: 2,
      skids: 2,
      piping: 3,
      spools: 3,
      steel: 4,
      'structural-steel': 4,
      fireproofing: 5,
      'fire-protection': 5,
      coating: 5,
      piling: 6,
      marine: 6,
      other: 7
    };
    if (Object.prototype.hasOwnProperty.call(indexByKey, param)) {
      packageSelect.selectedIndex = indexByKey[param];
    }
  }

  // Copy structured RFQ email template for attachments/drawings sent to projects@soexeng.com
  const copyBtn = document.getElementById('copyRfqTemplate');
  const copyStatus = document.getElementById('copyRfqStatus');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const isZh = document.body.classList.contains('zh');
      const selectedPkg = packageSelect ? packageSelect.options[packageSelect.selectedIndex].textContent : '';
      const template = isZh
        ? [
            '收件人：projects@soexeng.com',
            '主题：RFQ — [项目名称] / ' + (selectedPkg || '[供货包类别]'),
            '',
            '1. 项目名称与地点（国家/城市）：',
            '2. 供货包 / 产品类别：' + selectedPkg,
            '3. 预计数量 / 吨位：',
            '4. 适用规范与标准（ASME / EN / ISO / GOST 等）：',
            '5. 防腐 / 防火涂装要求（如适用）：',
            '6. 期望贸易术语（Incoterms 2020：EXW / FCA / FOB / CFR / CIF / DAP）及目的港/交货地：',
            '7. 目标到场日期（ROS）与报价截止日期：',
            '8. 附件清单（图纸 / 数据表 / BOM / ITP 要求）：'
          ].join('\n')
        : [
            'To: projects@soexeng.com',
            'Subject: RFQ — [Project Name] / ' + (selectedPkg || '[Package]'),
            '',
            '1. Project name & destination (country / site):',
            '2. Package / product category: ' + selectedPkg,
            '3. Estimated quantity / tonnage:',
            '4. Governing codes & standards (ASME / EN / ISO / GOST, etc.):',
            '5. Coating / fireproofing requirements (if applicable):',
            '6. Preferred Incoterms 2020 (EXW / FCA / FOB / CFR / CIF / DAP) & delivery point:',
            '7. Required-on-site (ROS) date & bid closing date:',
            '8. Attached documents (datasheets / drawings / BOM / ITP / MDR requirements):'
          ].join('\n');

      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(template);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        const ta = document.createElement('textarea');
        ta.value = template;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          copied = document.execCommand('copy');
        } catch {
          copied = false;
        }
        document.body.removeChild(ta);
      }
      if (copyStatus) {
        copyStatus.textContent = copied
          ? (isZh ? '已复制询价邮件模板，可直接粘贴至邮件发送至 projects@soexeng.com。' : 'RFQ email template copied — paste into your email to projects@soexeng.com.')
          : (isZh ? '请手动发送询价至 projects@soexeng.com。' : 'Could not access clipboard. Please email projects@soexeng.com directly.');
        copyStatus.hidden = false;
      }
    });
  }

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
      const isZh = document.body.classList.contains('zh');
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
          signal: controller.signal
        });
        const result = await response.json();
        if (!response.ok || !(result.success === true || result.success === 'true')) {
          throw new Error('Submission rejected');
        }
        const refSuffix = result.reference ? ' (' + result.reference + ')' : '';
        ok.textContent = isZh
          ? '询价已提交' + refSuffix + '，我们的工程团队将通过电子邮件回复。'
          : 'RFQ submitted' + refSuffix + '. Our engineering team will respond by email.';
        ok.style.display = 'block';
        ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        form.reset();
      } catch {
        error.textContent = isZh
          ? '无法确认提交是否成功。您填写的内容已保留。请直接发送邮件至 projects@soexeng.com。'
          : 'We could not confirm submission. Your details are still here. Please email projects@soexeng.com directly.';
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
