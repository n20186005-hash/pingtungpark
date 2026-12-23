(() => {
  const controls = document.querySelector('[data-analytics-preferences]');
  if (!controls || window !== top) return;

  const { storageKey, framePath } = controls.dataset;
  const allow = controls.querySelector('[data-allow]');
  const decline = controls.querySelector('[data-decline]');
  const status = controls.querySelector('[data-status]');
  let frame;
  let pageViewQueued = false;
  let leaving = false;
  let keepOff = false;
  let localSaveFailed = false;
  let channel;

  try {
    channel = new BroadcastChannel(storageKey);
  } catch {
    // The storage event still synchronizes successfully saved choices.
  }

  function readPreference() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return undefined;
    }
  }

  function stopAnalytics() {
    if (!frame) return;
    try {
      frame.contentWindow.stopPingtungAnalytics?.();
    } catch {
      // The frame may still be navigating or already unavailable.
    }
    frame.remove();
    frame = undefined;
  }

  function parentPage() {
    let referrer = '';
    if (document.referrer) {
      const url = new URL(document.referrer);
      referrer = url.origin === location.origin ? url.origin + url.pathname : url.origin;
    }
    return {
      page_location: location.origin + location.pathname,
      page_title: document.title,
      page_referrer: referrer
    };
  }

  function startAnalytics() {
    if (leaving || frame || pageViewQueued || localSaveFailed || keepOff || readPreference() !== 'granted') return;

    const candidate = document.createElement('iframe');
    candidate.src = framePath;
    candidate.hidden = true;
    candidate.title = controls.dataset.frameTitle;
    candidate.referrerPolicy = 'no-referrer';
    candidate.addEventListener('load', () => {
      if (candidate !== frame) return;
      if (!leaving && !localSaveFailed && !keepOff && readPreference() === 'granted') {
        try {
          pageViewQueued = candidate.contentWindow.startPingtungAnalytics?.(parentPage()) === true;
        } catch {
          // Unreachable frame or unreadable preference leaves analytics off.
        }
      }
      if (!pageViewQueued) stopAnalytics();
    }, { once: true });
    frame = candidate;
    document.body.append(candidate);
  }

  function refresh() {
    const preference = readPreference();
    const granted = !localSaveFailed && !keepOff && preference === 'granted';
    status.textContent = localSaveFailed || keepOff || preference === undefined
      ? controls.dataset.storageError
      : granted ? controls.dataset.on : controls.dataset.off;
    allow.setAttribute('aria-pressed', String(granted));
    decline.setAttribute('aria-pressed', String(!granted));
    if (granted) startAnalytics();
    else stopAnalytics();
  }

  function save(preference) {
    if (preference === 'denied') stopAnalytics();

    let saved = false;
    try {
      const staleGrant = localSaveFailed && preference === 'granted' && readPreference() === 'granted';
      // Prove a fresh write when a failed revoke left the old grant readable.
      if (staleGrant) localStorage.setItem(storageKey, 'denied');
      if (!staleGrant || readPreference() === 'denied') {
        localStorage.setItem(storageKey, preference);
        saved = readPreference() === preference;
      }
    } catch {
      // A failed write must leave this page off.
    }

    if (!saved && preference === 'denied' && readPreference() === 'granted') {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // An older saved grant can survive if the browser also blocks removal.
      }
    }

    // Passive synchronization can clear keepOff, but only this document can
    // recover from its own failed save by explicitly granting again.
    if (!saved) localSaveFailed = true;
    else if (preference === 'granted') localSaveFailed = false;
    keepOff = !saved;
    if (saved || preference === 'denied') channel?.postMessage(saved ? preference : 'keep-off');
    refresh();
  }

  allow.addEventListener('click', () => save('granted'));
  decline.addEventListener('click', () => save('denied'));
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    // Read the current value because events may arrive after a newer choice.
    if (event.newValue === readPreference() || event.key === null) keepOff = false;
    refresh();
  });
  channel?.addEventListener('message', (event) => {
    if (event.data === 'keep-off') keepOff = true;
    else if ((event.data === 'granted' || event.data === 'denied') && event.data === readPreference()) {
      keepOff = false;
    } else return;
    refresh();
  });
  window.addEventListener('pagehide', () => {
    leaving = true;
    stopAnalytics();
  });
  window.addEventListener('pageshow', () => {
    leaving = false;
    refresh();
  });
  document.addEventListener('visibilitychange', refresh);

  refresh();
  controls.hidden = false;
})();
