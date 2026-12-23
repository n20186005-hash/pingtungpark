import { createHash } from 'node:crypto';

export const analyticsFramePath = '/analytics-frame';
export const analyticsPreferenceKey = 'pingtungpark:analytics:v1';

const measurementId = 'G-HXM22WWPKP';
const script = `
(() => {
  if (parent === window || parent !== top) return;
  try {
    if (parent.location.origin !== location.origin) return;
  } catch {
    return;
  }

  const id = ${JSON.stringify(measurementId)};
  let started = false;

  window.startPingtungAnalytics = (page) => {
    if (started || localStorage.getItem(${JSON.stringify(analyticsPreferenceKey)}) !== 'granted') return false;
    started = true;
    window.dataLayer = [];
    function gtag() { window.dataLayer.push(arguments); }

    gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    gtag('js', new Date());
    gtag('config', id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...page
    });
    gtag('event', 'page_view', { ...page, send_to: id });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(tag);
    return true;
  };

  window.stopPingtungAnalytics = () => {
    started = true;
    window['ga-disable-' + id] = true;
  };
})();
`;
const hash = createHash('sha256').update(script).digest('base64');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<title>Pingtung Park analytics</title>
<script>${script}</script>
</head><body></body>
</html>`;

export function analyticsFrameResponse(method) {
  const allowed = method === 'GET' || method === 'HEAD';
  const headers = new Headers({
    'Cache-Control': 'no-store, no-transform',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'SAMEORIGIN',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `frame-ancestors 'self'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}' https://www.googletagmanager.com`
  });
  if (!allowed) {
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, { status: 405, headers });
  }
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(method === 'HEAD' ? null : html, { headers });
}
