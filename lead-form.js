(function () {
  'use strict';
  const cfg = window.IDMAX_CONFIG || {};
  const pixel = String(cfg.metaPixelId || '').trim();
  const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid'];

  function initPixel() {
    if (!/^\d+$/.test(pixel)) return;
    if (!window.fbq) {
      const q = window.fbq = function () {
        if (q.callMethod) q.callMethod.apply(q, arguments);
        else q.queue.push(arguments);
      };
      window._fbq = window._fbq || q;
      q.push = q;
      q.loaded = true;
      q.version = '2.0';
      q.queue = [];
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    window.fbq('init', pixel);
    window.fbq('track', 'PageView');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('[data-lead-form]');
    if (!form) return;
    const button = form.querySelector('button[type=submit]');
    const label = button.innerHTML;
    const status = document.getElementById('form-status');
    const endpoint = String(cfg.googleAppsScriptUrl || '').trim();
    let pending = false;
    function show(message, ok = false) {
      status.textContent = message;
      status.classList.remove('hidden');
      status.style.color = ok ? '#28583E' : '#962F29';
    }
    function attribution() {
      const params = new URLSearchParams(location.search);
      const values = {landing_page: location.href, referrer: document.referrer, user_agent: navigator.userAgent};
      for (const key of keys) {
        let value = params.get(key) || '';
        try {
          if (value) sessionStorage.setItem('idmax_' + key, value);
          else value = sessionStorage.getItem('idmax_' + key) || '';
        } catch (_) {}
        values[key] = value;
      }
      for (const key of Object.keys(values)) {
        const input = form.elements.namedItem(key);
        if (input) input.value = values[key];
      }
    }
    attribution();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (pending || !form.reportValidity()) return;
      attribution();
      const fields = new FormData(form);
      if (String(fields.get('website') || '').trim()) return;
      if (!String(fields.get('full_name') || '').trim() ||
          String(fields.get('phone') || '').replace(/\D/g, '').length < 8) {
        return show('Vui lòng kiểm tra lại họ tên và số điện thoại hoặc Zalo.');
      }
      if (!endpoint.startsWith('https://script.google.com/macros/s/') || !endpoint.endsWith('/exec')) {
        return show('Hiện chưa thể gửi yêu cầu. Vui lòng gọi IDMAX: 0931 321 888.');
      }
      pending = true;
      button.disabled = true;
      button.textContent = 'Đang gửi thông tin...';
      status.classList.add('hidden');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      try {
        // One simple POST. Never resubmit if the response is lost.
        const response = await fetch(endpoint, {
          method: 'POST', body: new URLSearchParams(fields),
          credentials: 'omit', redirect: 'follow', signal: controller.signal
        });
        if (!response.ok) throw new Error('HTTP');
        const result = await response.json();
        if (result.status !== 'success') {
          return show('Chưa ghi nhận được yêu cầu. Vui lòng kiểm tra thông tin hoặc gọi IDMAX: 0931 321 888.');
        }
        form.reset();
        attribution();
        show('Yêu cầu đã được gửi. IDMAX sẽ liên hệ để trao đổi với bạn trước khi báo giá.', true);
        // A resolved submission reaches this point only once. No form data goes in the event.
        try {
          if (typeof window.fbq === 'function' && /^\d+$/.test(pixel)) {
            const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
            window.fbq('trackSingle', pixel, 'Lead', {
              content_name: cfg.formName || 'IDMAX Fashion Logo Consultation',
              content_category: 'Logo design'
            }, {eventID: id});
          }
        } catch (_) { /* A blocked Pixel must not change a successful registration. */ }
      } catch (_) {
        show('Chưa xác nhận được kết quả. Yêu cầu có thể đã được lưu. Vui lòng gọi 0931 321 888 trước khi gửi lại.');
      } finally {
        clearTimeout(timeout);
        pending = false;
        button.disabled = false;
        button.innerHTML = label;
      }
    });
    try { initPixel(); } catch (_) {}
  }, {once: true});
}());
