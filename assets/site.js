(function () {
  var root = document.documentElement;
  var btn = document.getElementById('themeToggle');
  var slot = document.getElementById('brandLogoSlot');
  var saved = null;
  try { saved = localStorage.getItem('sitrep-swiss-theme'); } catch (e) {}
  var currentTheme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  function tileSvg(mode) {
    var dark = mode === 'dark';
    var left = dark ? '#1e293b' : '#0f172a';
    var topR = dark ? '#f87171' : '#dc2626';
    var botR = dark ? '#38bdf8' : '#0369a1';
    var circ = dark ? '#fbbf24' : '#f59e0b';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 64 64">' +
      '<rect x="6" y="6" width="25" height="52" fill="' + left + '"/>' +
      '<rect x="33" y="6" width="25" height="25" fill="' + topR + '"/>' +
      '<rect x="33" y="33" width="25" height="25" fill="' + botR + '"/>' +
      '<circle cx="18.5" cy="19" r="4.8" fill="' + circ + '"/></svg>';
  }

  function applyTheme(mode) {
    currentTheme = mode;
    root.setAttribute('data-theme', mode);
    if (btn) btn.textContent = mode === 'dark' ? 'Light mode' : 'Dark mode';
    if (slot) slot.innerHTML = tileSvg(mode);
    try { localStorage.setItem('sitrep-swiss-theme', mode); } catch (e) {}
  }

  applyTheme(currentTheme);
  if (btn) {
    btn.addEventListener('click', function () {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
  }

  // Homepage archive search (only active when #archiveSearch and #archiveGrid exist)
  var searchInput = document.getElementById('archiveSearch');
  var archiveGrid = document.getElementById('archiveGrid');
  var searchStatus = document.getElementById('searchStatus');
  if (searchInput && archiveGrid) {
    var defaultHtml = archiveGrid.innerHTML;
    var catalogCache = null;

    var esc = function (s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };
    var safeHref = function (u) {
      var s = String(u || '').trim();
      return /^episodes\/\d{4}-\d{2}-\d{2}\.html$/.test(s) ? s : '#';
    };

    var renderMatches = function (items, query) {
      if (!query) {
        archiveGrid.innerHTML = defaultHtml;
        if (searchStatus) searchStatus.textContent = '';
        return;
      }
      if (!items.length) {
        archiveGrid.innerHTML = '<div class="empty-state">No editions match "' + esc(query) + '".</div>';
        if (searchStatus) searchStatus.textContent = '0 matches';
        return;
      }
      var htmlOut = items.map(function (ep, idx) {
        var names = (ep.priorities || []).map(function (p) { return p.short_name; }).join(', ');
        var cves = (ep.priorities || []).map(function (p) { return p.cve; }).join(' · ');
        var dot = idx === 0 && catalogCache && ep.episode_date === catalogCache[0].episode_date
          ? '<span class="amber-dot" aria-hidden="true"></span>' : '';
        var latestTag = dot ? ' · LATEST' : '';
        return '<a class="arch-card" href="' + safeHref(ep.url) + '">' +
          '<div class="arch-date">' + dot + esc(ep.episode_date) + latestTag + '</div>' +
          '<div class="arch-topics">' + esc(names) + '</div>' +
          '<div class="arch-meta">' + esc(cves) + '</div>' +
          '</a>';
      }).join('');
      archiveGrid.innerHTML = htmlOut;
      if (searchStatus) searchStatus.textContent = items.length + (items.length === 1 ? ' match' : ' matches');
    };

    var runSearch = function () {
      var q = searchInput.value.trim().toLowerCase();
      if (!q) {
        renderMatches([], '');
        return;
      }
      if (catalogCache) {
        var filtered = catalogCache.filter(function (ep) {
          return String(ep.search_text || '').toLowerCase().indexOf(q) !== -1;
        });
        renderMatches(filtered, q);
        return;
      }
      fetch('editions.json')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (data) {
          catalogCache = Array.isArray(data) ? data : [];
          runSearch();
        })
        .catch(function () {
          if (searchStatus) searchStatus.textContent = 'Search index unavailable offline';
        });
    };

    searchInput.addEventListener('input', runSearch);
  }

  // Episode checklist persistence + emerald progress indicators
  var boxes = Array.prototype.slice.call(document.querySelectorAll('input[data-check-key]'));
  if (boxes.length) {
    var prog = document.getElementById('progressLabel');
    var progPct = document.getElementById('progressPct');
    var progFill = document.getElementById('progressFill');
    var progTrack = document.getElementById('progressTrack');
    var stickyProg = document.getElementById('stickyProgress');
    var resetBtn = document.getElementById('resetChecks');
    var cards = Array.prototype.slice.call(document.querySelectorAll('article.p-card[data-priority-rank]'));

    var updateProgress = function () {
      var total = boxes.length;
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var pct = total ? Math.round((done / total) * 100) : 0;

      if (prog) prog.textContent = 'Checklist: ' + done + ' / ' + total;
      if (progPct) progPct.textContent = pct + '%';
      if (progFill) progFill.style.width = pct + '%';
      if (stickyProg) stickyProg.style.width = pct + '%';
      if (progTrack) progTrack.setAttribute('aria-valuenow', String(pct));
      if (resetBtn) resetBtn.hidden = (done === 0);

      boxes.forEach(function (box) {
        var lbl = box.closest('.check-item');
        if (lbl) lbl.classList.toggle('is-checked', box.checked);
      });

      cards.forEach(function (card) {
        var rk = card.getAttribute('data-priority-rank');
        var cBoxes = Array.prototype.slice.call(card.querySelectorAll('input[data-check-key]'));
        var cTotal = cBoxes.length;
        var cDone = cBoxes.filter(function (b) { return b.checked; }).length;
        var complete = cTotal > 0 && cDone === cTotal;
        card.classList.toggle('is-complete', complete);

        var tile = document.querySelector('.triage-cell[data-triage-rank="' + rk + '"]');
        if (tile) {
          tile.classList.toggle('is-complete', complete);
          var segs = Array.prototype.slice.call(tile.querySelectorAll('.tc-prog i'));
          segs.forEach(function (seg, idx) {
            seg.classList.toggle('done', idx < cDone);
          });
        }
      });
    };

    boxes.forEach(function (box) {
      var k = box.getAttribute('data-check-key');
      try {
        if (localStorage.getItem(k) === '1') box.checked = true;
      } catch (e) {}
      box.addEventListener('change', function () {
        try { localStorage.setItem(k, box.checked ? '1' : '0'); } catch (e) {}
        updateProgress();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        boxes.forEach(function (box) {
          box.checked = false;
          var k = box.getAttribute('data-check-key');
          try { localStorage.setItem(k, '0'); } catch (e) {}
        });
        updateProgress();
      });
    }
    updateProgress();
  }

  // Copy buttons (Copy URL, Copy Triage Brief, Copy IOCs) with fallback
  function copyText(txt, doneCb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(doneCb).catch(function () {
        fallbackCopy(txt, doneCb);
      });
      return;
    }
    fallbackCopy(txt, doneCb);
  }
  function fallbackCopy(txt, doneCb) {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      doneCb();
    } catch (e) {}
  }

  Array.prototype.slice.call(document.querySelectorAll('button[data-copy-text]')).forEach(function (b) {
    b.addEventListener('click', function () {
      var txt = b.getAttribute('data-copy-text') || '';
      var orig = b.textContent;
      copyText(txt, function () {
        b.textContent = 'Copied';
        setTimeout(function () { b.textContent = orig; }, 1400);
      });
    });
  });
})();
