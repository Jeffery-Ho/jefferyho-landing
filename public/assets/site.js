(function () {
  var root = document.documentElement;
  var body = document.body;
  var HOME = body.getAttribute("data-home") || "/";
  var isSitePage = function (pathname) {
    if (!pathname || pathname.indexOf("/download") === 0 || pathname.indexOf("/en-US/download") === 0) return false;
    return /\/$/.test(pathname);
  };
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var store = function (kind, key, value) {
    try {
      var s = kind === "local" ? localStorage : sessionStorage;
      if (value === undefined) return JSON.parse(s.getItem(key));
      s.setItem(key, JSON.stringify(value));
    } catch (e) {}
    return null;
  };
  var desktop = window.matchMedia("(min-width: 761px)");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- theme ----------
  var THEMES = ["system", "light", "dark"];
  var theme = (function () {
    try {
      var t = localStorage.getItem("theme");
      return t === "light" || t === "dark" ? t : "system";
    } catch (e) {
      return "system";
    }
  })();
  function applyTheme() {
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    root.setAttribute("data-theme-choice", theme);
    var btn = $("[data-theme-toggle]");
    if (btn) {
      var label = btn.getAttribute("data-label-" + theme) || theme;
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    }
  }
  applyTheme();
  var themeBtn = $("[data-theme-toggle]");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
      try {
        if (theme === "system") localStorage.removeItem("theme");
        else localStorage.setItem("theme", theme);
      } catch (e) {}
      applyTheme();
    });
  }

  // ---------- sidebar: drawer on narrow screens, resize + collapse on wide screens ----------
  var side = $("[data-side]");
  var scrim = $("[data-scrim]");
  var menuBtn = $("[data-menu]");
  var sideToggleBtn = $("[data-side-toggle]");
  var sideExpandBtn = $("[data-side-expand]");
  var sideResizer = $("[data-side-resize]");
  var DEFAULT_SIDE_W = 256;
  var MIN_SIDE_W = 192;
  var MAX_SIDE_W = 420;
  var SNAP_COLLAPSE_W = 110;
  var sideAnimTimer;
  var sideCollapsed = root.hasAttribute("data-side-collapsed");
  var sideWidth = (function () {
    try {
      var w = parseInt(localStorage.getItem("v2-side-w"), 10);
      return w >= MIN_SIDE_W && w <= MAX_SIDE_W ? w : DEFAULT_SIDE_W;
    } catch (e) {
      return DEFAULT_SIDE_W;
    }
  })();

  function setDrawer(open) {
    if (!side) return;
    side.classList.toggle("open", open);
    if (scrim) scrim.hidden = !open;
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { setDrawer(!side.classList.contains("open")); });
  if (scrim) scrim.addEventListener("click", function () { setDrawer(false); });

  function maxSideWidth() {
    return Math.max(MIN_SIDE_W, Math.min(MAX_SIDE_W, Math.floor(window.innerWidth * 0.45)));
  }
  function clampSideWidth(w) {
    return Math.max(MIN_SIDE_W, Math.min(maxSideWidth(), Math.round(w)));
  }
  function syncSideAria() {
    var expanded = sideCollapsed ? "false" : "true";
    if (sideToggleBtn) sideToggleBtn.setAttribute("aria-expanded", expanded);
    if (sideExpandBtn) sideExpandBtn.setAttribute("aria-expanded", expanded);
    if (sideResizer) {
      sideResizer.setAttribute("aria-valuenow", String(sideWidth));
      sideResizer.setAttribute("aria-valuemax", String(maxSideWidth()));
    }
  }
  function setSideWidth(w, persist) {
    sideWidth = clampSideWidth(w);
    root.style.setProperty("--side-w", sideWidth + "px");
    if (persist !== false) {
      try { localStorage.setItem("v2-side-w", String(sideWidth)); } catch (e) {}
    }
    syncSideAria();
  }
  function setSideCollapsed(collapsed, animate, persist) {
    if (sideCollapsed === collapsed) return;
    sideCollapsed = collapsed;
    if (animate && !reduceMotion.matches) {
      root.setAttribute("data-side-anim", "");
      clearTimeout(sideAnimTimer);
      sideAnimTimer = setTimeout(function () { root.removeAttribute("data-side-anim"); }, 240);
    }
    if (collapsed) root.setAttribute("data-side-collapsed", "");
    else root.removeAttribute("data-side-collapsed");
    if (persist !== false) {
      try {
        if (collapsed) localStorage.setItem("v2-side-collapsed", "1");
        else localStorage.removeItem("v2-side-collapsed");
      } catch (e) {}
    }
    syncSideAria();
  }
  syncSideAria();

  if (sideToggleBtn) {
    sideToggleBtn.addEventListener("click", function (e) {
      if (!desktop.matches) {
        setDrawer(false);
        return;
      }
      setSideCollapsed(true, true, true);
      if (e.detail === 0 && sideExpandBtn) sideExpandBtn.focus();
    });
  }
  if (sideExpandBtn) {
    sideExpandBtn.addEventListener("click", function (e) {
      setSideCollapsed(false, true, true);
      if (e.detail === 0 && sideToggleBtn) sideToggleBtn.focus();
    });
  }
  if (sideResizer && side) {
    sideResizer.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || !desktop.matches) return;
      e.preventDefault();
      var startX = e.clientX;
      var startW = side.getBoundingClientRect().width;
      var preDragW = sideWidth;
      var moved = false;
      root.removeAttribute("data-side-anim");
      root.setAttribute("data-resizing", "");
      function onMove(ev) {
        var dx = ev.clientX - startX;
        if (!moved && Math.abs(dx) < 2) return;
        moved = true;
        var next = startW + dx;
        if (next < SNAP_COLLAPSE_W) {
          setSideWidth(preDragW, false);
          setSideCollapsed(true, false, true);
        } else {
          if (sideCollapsed) setSideCollapsed(false, false, true);
          setSideWidth(next, false);
        }
      }
      function onEnd() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        root.removeAttribute("data-resizing");
        if (moved) {
          try { localStorage.setItem("v2-side-w", String(sideCollapsed ? preDragW : sideWidth)); } catch (err) {}
        }
      }
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    });
    sideResizer.addEventListener("dblclick", function () {
      if (!desktop.matches) return;
      setSideCollapsed(false, false, true);
      setSideWidth(DEFAULT_SIDE_W, true);
    });
    sideResizer.addEventListener("keydown", function (e) {
      if (!desktop.matches) return;
      var step = e.shiftKey ? 32 : 16;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (sideWidth - step < MIN_SIDE_W) {
          setSideCollapsed(true, true, true);
          if (sideExpandBtn) sideExpandBtn.focus();
        } else {
          setSideWidth(sideWidth - step, true);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (sideCollapsed) setSideCollapsed(false, true, true);
        else setSideWidth(sideWidth + step, true);
      } else if (e.key === "Home") {
        e.preventDefault();
        setSideWidth(MIN_SIDE_W, true);
      } else if (e.key === "End") {
        e.preventDefault();
        setSideWidth(maxSideWidth(), true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        setSideCollapsed(true, true, true);
        if (sideExpandBtn) sideExpandBtn.focus();
      }
    });
  }

  // ---------- sidebar: search ----------
  var searchInput = $("[data-search-input]");
  var searchResults = $("[data-search-results]");
  var searchEmpty = $("[data-search-empty]");
  var homeItem = $(".side-home");
  function runSearch() {
    var q = searchInput.value.trim().toLowerCase();
    var total = 0;
    if (searchResults) searchResults.hidden = !q;
    $$(".side-item[data-search]").forEach(function (a) {
      var hit = !q || a.getAttribute("data-search").indexOf(q) >= 0;
      a.setAttribute("data-hit", hit ? "1" : "0");
      if (hit && q) total++;
    });
    if (homeItem) homeItem.setAttribute("data-hit", q ? "0" : "1");
    if (searchEmpty) searchEmpty.hidden = !q || total > 0;
  }
  if (searchInput) {
    searchInput.addEventListener("input", runSearch);
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        searchInput.value = "";
        runSearch();
        searchInput.blur();
      } else if (e.key === "Enter") {
        var first = $$(".side-item[data-search]").filter(function (a) { return a.offsetParent && a.getAttribute("data-hit") !== "0"; })[0];
        if (first) first.click();
      }
    });
  }
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key === "\\") {
      e.preventDefault();
      if (!desktop.matches) setDrawer(!side.classList.contains("open"));
      else setSideCollapsed(!sideCollapsed, true, true);
    } else if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K") && searchInput) {
      e.preventDefault();
      if (!desktop.matches) setDrawer(true);
      else if (sideCollapsed) setSideCollapsed(false, true, true);
      searchInput.focus();
      searchInput.select();
    } else if (e.key === "Escape") {
      setDrawer(false);
    }
  });

  // ---------- per-panel behaviour ----------
  function initPanel(panel) {
    if (panel.__ready) return;
    panel.__ready = true;
    initEmbed(panel);
    initTyping(panel);
    initToc(panel);
    initToolCards(panel);
    initMap(panel);
    initSpotify(panel);
  }

  // ---------- persistent Spotify preview player ----------
  var spotifyAudio = new Audio();
  spotifyAudio.preload = "none";
  var spotifyCurrent = null; // { id, name, artists, cover, previewUrl, url }
  var spotifyListeners = [];

  function notifySpotify() {
    var playing = !!spotifyCurrent && !spotifyAudio.paused && !spotifyAudio.ended;
    var sidePlayer = $("[data-side-player]");
    if (sidePlayer) {
      if (spotifyCurrent) {
        sidePlayer.setAttribute("data-has-track", "1");
        sidePlayer.setAttribute("data-playing", playing ? "1" : "0");
        var img = $("[data-player-cover]", sidePlayer);
        if (img && img.tagName === "IMG" && spotifyCurrent.cover && img.getAttribute("src") !== spotifyCurrent.cover) {
          img.src = spotifyCurrent.cover;
          img.alt = spotifyCurrent.name;
        }
        var titleEl = $("[data-player-title]", sidePlayer);
        if (titleEl) titleEl.textContent = spotifyCurrent.name;
        var metaEl = $("[data-player-meta]", sidePlayer);
        if (metaEl) metaEl.textContent = spotifyCurrent.artists || "";
      } else {
        sidePlayer.removeAttribute("data-has-track");
        sidePlayer.removeAttribute("data-playing");
      }
    }
    for (var i = 0; i < spotifyListeners.length; i++) spotifyListeners[i](spotifyCurrent, playing);
  }

  function updateSpotifyProgress() {
    var bar = $("[data-player-progress]");
    if (!bar) return;
    var dur = spotifyAudio.duration;
    var ratio = dur && isFinite(dur) && dur > 0 ? Math.min(1, Math.max(0, spotifyAudio.currentTime / dur)) : 0;
    bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
  }

  function playSpotifyTrack(track) {
    if (!track || !track.previewUrl) {
      if (track && track.url) window.open(track.url, "_blank", "noopener");
      return;
    }
    if (spotifyCurrent && spotifyCurrent.id === track.id && spotifyAudio.src) {
      if (spotifyAudio.paused || spotifyAudio.ended) {
        if (spotifyAudio.ended) spotifyAudio.currentTime = 0;
        spotifyAudio.play().catch(function () {});
      } else {
        spotifyAudio.pause();
      }
      notifySpotify();
      return;
    }
    spotifyCurrent = track;
    spotifyAudio.src = track.previewUrl;
    spotifyAudio.currentTime = 0;
    updateSpotifyProgress();
    spotifyAudio.play().catch(function () {});
    notifySpotify();
  }

  spotifyAudio.addEventListener("play", notifySpotify);
  spotifyAudio.addEventListener("pause", notifySpotify);
  spotifyAudio.addEventListener("ended", function () {
    updateSpotifyProgress();
    notifySpotify();
  });
  spotifyAudio.addEventListener("timeupdate", updateSpotifyProgress);

  var sidePlayerToggle = $("[data-player-toggle]");
  if (sidePlayerToggle) {
    sidePlayerToggle.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (spotifyCurrent && spotifyAudio.src) {
        playSpotifyTrack(spotifyCurrent);
      } else {
        var link = $(".side-spotify-link");
        if (link) link.click();
      }
    });
  }

  function initSpotify(panel) {
    var app = $("[data-spotify-app]", panel);
    if (!app) return;
    var dataEl = $("[data-spotify-data]", app);
    if (!dataEl) return;
    var parsed;
    try {
      parsed = JSON.parse(dataEl.textContent || "{}");
    } catch (e) {
      return;
    }
    var artists = Array.isArray(parsed.artists) ? parsed.artists : [];
    var albums = Array.isArray(parsed.albums) ? parsed.albums : [];
    var txt = parsed.i18n || {};
    var artistById = {};
    for (var a = 0; a < artists.length; a++) artistById[artists[a].id] = artists[a];
    var albumById = {};
    var albumByName = {};
    for (var b = 0; b < albums.length; b++) {
      albumById[albums[b].id] = albums[b];
      var key = String(albums[b].name || "").trim().toLowerCase();
      if (key && !albumByName[key]) albumByName[key] = albums[b];
    }

    var viewBtns = $$("[data-spotify-view]", app);
    var artistsSec = $('[data-spotify-section="artists"]', app);
    var albumsSec = $('[data-spotify-section="albums"]', app);
    var artistCards = $$("[data-artist-id]", app);
    var albumCards = $$("[data-album-id]", app);
    var drawer = $("[data-spotify-drawer]", app);
    var scrim = $("[data-spotify-scrim]", app);
    var drawerKind = $("[data-drawer-kind]", app);
    var drawerBody = $("[data-drawer-body]", app);
    var closeBtn = $("[data-spotify-close]", app);

    var selected = null; // { kind: "artist" | "album", id: string }
    var currentDrawerTracks = {};

    function fmtDuration(ms) {
      var total = Math.max(0, Math.floor((ms || 0) / 1000));
      var m = Math.floor(total / 60);
      var s = total % 60;
      return m + ":" + (s < 10 ? "0" : "") + s;
    }

    function escHtml(s) {
      return String(s || "").replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
      });
    }

    function syncTrackRows() {
      if (!drawerBody) return;
      var playing = !!spotifyCurrent && !spotifyAudio.paused && !spotifyAudio.ended;
      $$("[data-play-track]", drawerBody).forEach(function (btn) {
        var tid = btn.getAttribute("data-play-track");
        var isCurrent = !!spotifyCurrent && spotifyCurrent.id === tid;
        btn.classList.toggle("is-current", isCurrent);
        btn.classList.toggle("is-playing", isCurrent && playing);
        btn.setAttribute("aria-pressed", isCurrent && playing ? "true" : "false");
      });
    }
    spotifyListeners.push(syncTrackRows);

    function renderTrackList(tracks, fallbackArtist, fallbackCover) {
      currentDrawerTracks = {};
      return (tracks || [])
        .map(function (tr, idx) {
          var tid = tr.id || "t-" + idx;
          var item = {
            id: tid,
            name: tr.name,
            artists: tr.artists || fallbackArtist || "",
            cover: tr.cover || fallbackCover || "",
            previewUrl: tr.previewUrl || "",
            url: tr.url || "",
          };
          currentDrawerTracks[tid] = item;
          var sub = tr.album || item.artists;
          return (
            '<li class="spotify-dtrack-item">' +
            '<button type="button" class="spotify-dtrack-row" data-play-track="' + escHtml(tid) + '" aria-pressed="false">' +
            '<span class="spotify-dtrack-num"><span class="spotify-dtrack-idx">' + (idx + 1) + '</span><span class="spotify-dtrack-eq" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
            '<span class="spotify-dtrack-main"><span class="spotify-dtrack-name">' + escHtml(tr.name) + "</span>" +
            (sub ? '<span class="spotify-dtrack-sub">' + escHtml(sub) + "</span>" : "") +
            "</span>" +
            '<span class="spotify-dtrack-dur">' + fmtDuration(tr.durationMs) + "</span>" +
            "</button>" +
            "</li>"
          );
        })
        .join("");
    }

    function bindTrackButtons() {
      if (!drawerBody) return;
      $$("[data-play-track]", drawerBody).forEach(function (btn) {
        btn.addEventListener("click", function () {
          var tr = currentDrawerTracks[btn.getAttribute("data-play-track")];
          if (tr) playSpotifyTrack(tr);
        });
      });
      syncTrackRows();
    }

    function syncPressed() {
      for (var i = 0; i < artistCards.length; i++) {
        var on = !!selected && selected.kind === "artist" && artistCards[i].getAttribute("data-artist-id") === selected.id;
        artistCards[i].setAttribute("aria-pressed", on ? "true" : "false");
        artistCards[i].classList.toggle("is-active", on);
      }
      for (var j = 0; j < albumCards.length; j++) {
        var onA = !!selected && selected.kind === "album" && albumCards[j].getAttribute("data-album-id") === selected.id;
        albumCards[j].setAttribute("aria-pressed", onA ? "true" : "false");
        albumCards[j].classList.toggle("is-active", onA);
      }
    }

    function showDrawer() {
      if (drawer) {
        drawer.hidden = false;
        drawer.setAttribute("aria-hidden", "false");
      }
      if (scrim) scrim.hidden = false;
      requestAnimationFrame(function () {
        if (drawer) drawer.classList.add("is-open");
        if (scrim) scrim.classList.add("is-open");
      });
      app.classList.add("has-drawer");
    }

    function closeDrawer() {
      selected = null;
      syncPressed();
      if (drawer) {
        drawer.classList.remove("is-open");
        drawer.setAttribute("aria-hidden", "true");
      }
      if (scrim) scrim.classList.remove("is-open");
      app.classList.remove("has-drawer");
    }

    function openArtist(id) {
      if (selected && selected.kind === "artist" && selected.id === id) {
        closeDrawer();
        return;
      }
      var ar = artistById[id];
      if (!ar || !drawer || !drawerBody) return;
      selected = { kind: "artist", id: id };
      syncPressed();
      if (drawerKind) drawerKind.textContent = txt.artistRole || "Artist";

      var avatarHtml = ar.cover
        ? '<img class="spotify-drawer-avatar" src="' + escHtml(ar.cover) + '" width="80" height="80" alt="' + escHtml(ar.name) + '">'
        : '<span class="spotify-drawer-avatar spotify-cover-fallback" aria-hidden="true"></span>';
      var genresHtml = ar.genres && ar.genres.length
        ? '<p class="spotify-drawer-sub">' + escHtml(ar.genres.join(" · ")) + "</p>"
        : "";

      var tracksHtml = "";
      if (ar.myTracks && ar.myTracks.length) {
        tracksHtml =
          '<section class="spotify-drawer-sec">' +
          '<h3 class="spotify-drawer-sec-title">' + escHtml(txt.artistTracksHead || "My top tracks") + "</h3>" +
          '<ol class="spotify-dtracks">' + renderTrackList(ar.myTracks, ar.name, ar.cover) + "</ol>" +
          "</section>";
      }

      var albumsHtml = "";
      if (ar.albums && ar.albums.length) {
        var aRows = ar.albums
          .map(function (al) {
            var typeLabel = al.albumType === "single" ? (txt.singleLabel || "Single") : (txt.albumLabel || "Album");
            var metaBits = [];
            if (al.year) metaBits.push(al.year);
            metaBits.push(typeLabel);
            if (al.totalTracks) metaBits.push(String(al.totalTracks) + (txt.tracksSuffix || " tracks"));
            var thumb = al.cover
              ? '<img class="spotify-dalbum-cover" src="' + escHtml(al.cover) + '" width="44" height="44" alt="' + escHtml(al.name) + '" loading="lazy">'
              : '<span class="spotify-dalbum-cover spotify-cover-fallback" aria-hidden="true"></span>';
            var localAl = albumById[al.id] || albumByName[String(al.name || "").trim().toLowerCase()];
            if (localAl) {
              return (
                '<li><button type="button" class="spotify-dalbum-row" data-jump-album="' + escHtml(localAl.id) + '">' +
                thumb +
                '<span class="spotify-dalbum-info"><span class="spotify-dalbum-name">' + escHtml(al.name) + '</span><span class="spotify-dalbum-meta">' + escHtml(metaBits.join(" · ")) + "</span></span>" +
                "</button></li>"
              );
            }
            return (
              '<li><a class="spotify-dalbum-row" href="' + escHtml(al.url) + '" target="_blank" rel="noopener">' +
              thumb +
              '<span class="spotify-dalbum-info"><span class="spotify-dalbum-name">' + escHtml(al.name) + '</span><span class="spotify-dalbum-meta">' + escHtml(metaBits.join(" · ")) + "</span></span>" +
              "</a></li>"
            );
          })
          .join("");
        albumsHtml =
          '<section class="spotify-drawer-sec">' +
          '<h3 class="spotify-drawer-sec-title">' + escHtml(txt.artistAlbumsHead || "Albums") + "</h3>" +
          '<ul class="spotify-dalbums">' + aRows + "</ul>" +
          "</section>";
      }

      drawerBody.innerHTML =
        '<div class="spotify-drawer-hero">' +
        avatarHtml +
        '<div class="spotify-drawer-hero-text">' +
        '<h2 class="spotify-drawer-title">' + escHtml(ar.name) + "</h2>" +
        genresHtml +
        '<a class="spotify-open-btn spotify-drawer-cta" href="' + escHtml(ar.url) + '" target="_blank" rel="noopener"><span>' + escHtml(txt.openInSpotify || "Open in Spotify") + "</span></a>" +
        "</div>" +
        "</div>" +
        tracksHtml +
        albumsHtml;

      bindTrackButtons();
      $$("[data-jump-album]", drawerBody).forEach(function (btn) {
        btn.addEventListener("click", function () {
          openAlbum(btn.getAttribute("data-jump-album"));
        });
      });

      showDrawer();
      drawerBody.scrollTop = 0;
    }

    function openAlbum(id) {
      if (selected && selected.kind === "album" && selected.id === id) {
        closeDrawer();
        return;
      }
      var al = albumById[id];
      if (!al || !drawer || !drawerBody) return;
      selected = { kind: "album", id: id };
      syncPressed();
      if (drawerKind) drawerKind.textContent = txt.albumLabel || "Album";

      var coverHtml = al.cover
        ? '<img class="spotify-drawer-cover" src="' + escHtml(al.cover) + '" width="88" height="88" alt="' + escHtml(al.name) + '">'
        : '<span class="spotify-drawer-cover spotify-cover-fallback" aria-hidden="true"></span>';
      var metaBits = [];
      if (al.artists) metaBits.push(al.artists);
      if (al.year) metaBits.push(al.year);
      if (al.totalTracks) metaBits.push(String(al.totalTracks) + (txt.tracksSuffix || " tracks"));

      drawerBody.innerHTML =
        '<div class="spotify-drawer-hero">' +
        coverHtml +
        '<div class="spotify-drawer-hero-text">' +
        '<h2 class="spotify-drawer-title">' + escHtml(al.name) + "</h2>" +
        '<p class="spotify-drawer-sub">' + escHtml(metaBits.join(" · ")) + "</p>" +
        '<a class="spotify-open-btn spotify-drawer-cta" href="' + escHtml(al.url) + '" target="_blank" rel="noopener"><span>' + escHtml(txt.openInSpotify || "Open in Spotify") + "</span></a>" +
        "</div>" +
        "</div>" +
        '<section class="spotify-drawer-sec">' +
        '<h3 class="spotify-drawer-sec-title">' + escHtml(txt.albumTracksHead || "Top tracks") + "</h3>" +
        '<ol class="spotify-dtracks">' + renderTrackList(al.tracks, al.artists, al.cover) + "</ol>" +
        "</section>";

      bindTrackButtons();
      showDrawer();
      drawerBody.scrollTop = 0;
    }

    viewBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var view = btn.getAttribute("data-spotify-view") || "artists";
        for (var i = 0; i < viewBtns.length; i++) {
          viewBtns[i].setAttribute("aria-pressed", viewBtns[i] === btn ? "true" : "false");
        }
        if (artistsSec) artistsSec.hidden = view !== "artists";
        if (albumsSec) albumsSec.hidden = view !== "albums";
        if (selected) closeDrawer();
      });
    });

    artistCards.forEach(function (card) {
      card.addEventListener("click", function () {
        openArtist(card.getAttribute("data-artist-id"));
      });
    });

    albumCards.forEach(function (card) {
      card.addEventListener("click", function () {
        openAlbum(card.getAttribute("data-album-id"));
      });
    });

    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (scrim) scrim.addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && selected && !panel.hidden) {
        closeDrawer();
      }
    });
  }

  function initToolCards(panel) {
    var grid = $(".tools-grid", panel);
    if (!grid) return;
    var cards = $$(".tool-card", grid);
    if (!cards.length) return;
    var filters = $$("[data-tool-filter]", panel);
    if (filters.length) {
      filters.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var cat = btn.getAttribute("data-tool-filter") || "all";
          for (var i = 0; i < filters.length; i++) {
            filters[i].setAttribute("aria-pressed", filters[i] === btn ? "true" : "false");
          }
          for (var j = 0; j < cards.length; j++) {
            cards[j].hidden = cat !== "all" && cards[j].getAttribute("data-cat") !== cat;
          }
        });
      });
    }
    var raf = 0;
    var px = 0;
    var py = 0;
    grid.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType === "touch") return;
        px = e.clientX;
        py = e.clientY;
        if (!grid.hasAttribute("data-glow")) grid.setAttribute("data-glow", "");
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          for (var i = 0; i < cards.length; i++) {
            if (cards[i].hidden) continue;
            var r = cards[i].getBoundingClientRect();
            cards[i].style.setProperty("--mx", (px - r.left).toFixed(1) + "px");
            cards[i].style.setProperty("--my", (py - r.top).toFixed(1) + "px");
          }
        });
      },
      { passive: true }
    );
    grid.addEventListener("pointerleave", function () {
      grid.removeAttribute("data-glow");
    });
  }

  // Sites whose CSP frame-ancestors restricts parent origins load in an iframe on allowed origins,
  // and switch cleanly to the built-in screenshot intro page during local preview.
  function initEmbed(panel) {
    var wrap = $("[data-embed-origins]", panel);
    if (!wrap) return;
    var allowed = (wrap.getAttribute("data-embed-origins") || "").split(/\s+/);
    var frame = $("iframe[data-embed-src]", wrap);
    var fallback = $("[data-embed-fallback]", panel);
    if (allowed.indexOf(location.origin) >= 0) {
      if (frame && !frame.getAttribute("src")) frame.src = frame.getAttribute("data-embed-src");
    } else {
      wrap.hidden = true;
      if (fallback) fallback.hidden = false;
    }
  }

  // Embed address bar: copy the site URL (brief "copied" state) or reload the framed site.
  document.addEventListener("click", function (e) {
    var copyBtn = e.target.closest && e.target.closest("[data-embed-copy]");
    var reloadBtn = !copyBtn && e.target.closest && e.target.closest("[data-embed-reload]");
    if (!copyBtn && !reloadBtn) return;
    var bar = (copyBtn || reloadBtn).closest("[data-embed-bar]");
    if (reloadBtn) {
      var frame = bar && bar.parentNode.querySelector("iframe");
      if (frame && frame.src) frame.src = frame.src;
      return;
    }
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(copyBtn.getAttribute("data-embed-copy")).then(function () {
      bar.setAttribute("data-copied", "");
      clearTimeout(bar._copiedTimer);
      bar._copiedTimer = setTimeout(function () { bar.removeAttribute("data-copied"); }, 1400);
    }, function () {});
  });

  // Typing line in the prompt box: walks mixed text characters and inline app icon cards,
  // types them out, holds (pausing while hovered so stacked icons stay clickable), erases, and loops.
  function initTyping(panel) {
    var el = $("[data-typed]", panel);
    if (!el || reduceMotion.matches) return;
    var promptBox = el.closest ? el.closest(".prompt") : null;
    var boxHovered = false;
    if (promptBox) {
      promptBox.addEventListener("pointerenter", function () { boxHovered = true; });
      promptBox.addEventListener("pointerleave", function () { boxHovered = false; });
    }
    var rawText = el.textContent || "";
    var cjk = /[㐀-鿿]/.test(rawText);
    var pause = /[，。、；：！？,.;:!?]/;
    var tokens = [];
    var frag = document.createDocumentFragment();

    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var chars = Array.from ? Array.from(node.nodeValue) : node.nodeValue.split("");
        chars.forEach(function (ch) {
          var s = document.createElement("span");
          s.textContent = ch;
          s.hidden = true;
          frag.appendChild(s);
          tokens.push({ el: s, ch: ch, isApp: false });
        });
      } else if (node.nodeType === 1) {
        var apps = node.classList.contains("prompt-apps") ? $$(".prompt-app", node) : [node];
        if (node.classList.contains("prompt-apps") && apps.length) {
          var wrap = node.cloneNode(false);
          apps.forEach(function (app) {
            var clone = app.cloneNode(true);
            clone.hidden = true;
            wrap.appendChild(clone);
            tokens.push({ el: clone, ch: "", isApp: true, wrap: wrap });
          });
          frag.appendChild(wrap);
        } else {
          var single = node.cloneNode(true);
          single.hidden = true;
          frag.appendChild(single);
          tokens.push({ el: single, ch: "", isApp: true });
        }
      }
    });
    if (!tokens.length) return;

    var caret = document.createElement("span");
    caret.className = "typed-caret";
    caret.setAttribute("aria-hidden", "true");
    el.textContent = "";
    el.appendChild(frag);
    el.appendChild(caret);
    el.classList.add("typing");

    var i = 0;
    var deleting = false;
    var k = 0;

    function placeCaret() {
      if (i >= tokens.length) {
        el.appendChild(caret);
        return;
      }
      var next = tokens[i];
      if (next.wrap) {
        var anyVisibleInWrap = false;
        for (var j = 0; j < i; j++) {
          if (tokens[j].wrap === next.wrap) { anyVisibleInWrap = true; break; }
        }
        if (!anyVisibleInWrap) {
          el.insertBefore(caret, next.wrap);
        } else {
          next.wrap.insertBefore(caret, next.el);
        }
      } else {
        el.insertBefore(caret, next.el);
      }
    }

    function render(busy) {
      for (var idx = 0; idx < tokens.length; idx++) {
        tokens[idx].el.hidden = idx >= i;
      }
      $$(".prompt-apps", el).forEach(function (w) {
        w.hidden = !$$(".prompt-app:not([hidden])", w).length;
      });
      placeCaret();
      caret.classList.toggle("busy", busy);
    }
    render(false);

    function tick() {
      if (panel.hidden || document.hidden || !panel.isConnected) return setTimeout(tick, 400);
      if (deleting && i >= tokens.length && boxHovered) return setTimeout(tick, 300);
      if (!deleting) {
        i++;
        render(i < tokens.length);
        if (i >= tokens.length) {
          deleting = true;
          k = 0;
          return setTimeout(tick, 3400);
        }
        var cur = tokens[i - 1];
        if (cur.isApp) return setTimeout(tick, 150);
        var d = (cjk ? 85 : 32) + Math.random() * (cjk ? 50 : 35);
        if (pause.test(cur.ch)) d += cjk ? 260 : 200;
        return setTimeout(tick, d);
      }
      i--;
      render(i > 0);
      if (i <= 0) {
        deleting = false;
        return setTimeout(tick, 650);
      }
      k++;
      var floor = cjk ? 26 : 12;
      return setTimeout(tick, k === 1 ? 380 : Math.max(floor, 75 * Math.pow(0.88, k - 2)));
    }
    setTimeout(tick, 500);
  }

  // "On this page": mark the heading nearest the top of the panel.
  function initToc(panel) {
    var links = $$("[data-toc]", panel);
    if (!links.length || !("IntersectionObserver" in window)) return;
    var heads = links.map(function (a) { return panel.querySelector(a.getAttribute("href")); }).filter(Boolean);
    var visible = {};
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
        for (var i = 0; i < heads.length; i++) {
          if (visible[heads[i].id]) {
            var id = heads[i].id;
            links.forEach(function (a) {
              if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
              else a.removeAttribute("aria-current");
            });
            return;
          }
        }
      },
      { root: desktop.matches ? panel : null, rootMargin: "-24px 0px -60% 0px" }
    );
    heads.forEach(function (h) { io.observe(h); });
  }

  // ---------- Google Maps footprint panel ----------
  var leafletPromise = null;
  function loadLeaflet(cssUrl, jsUrl) {
    if (window.L) return Promise.resolve(window.L);
    if (leafletPromise) return leafletPromise;
    leafletPromise = new Promise(function (resolve, reject) {
      if (cssUrl && !$("link[data-leaflet]")) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = cssUrl;
        link.setAttribute("data-leaflet", "");
        document.head.appendChild(link);
      }
      var s = document.createElement("script");
      s.src = jsUrl;
      s.defer = true;
      s.onload = function () { resolve(window.L); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return leafletPromise;
  }

  // WGS-84 -> GCJ-02 so Mainland China city pins sit accurately on Google Maps road tiles.
  function toGcj02(lat, lng) {
    var PI = Math.PI;
    var a = 6378245.0;
    var ee = 0.00669342162296594323;
    var x = lng - 105.0;
    var y = lat - 35.0;
    var dLat = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    dLat += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    dLat += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
    dLat += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
    var dLng = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    dLng += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    dLng += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
    dLng += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
    var radLat = (lat / 180.0) * PI;
    var magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * PI);
    dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * PI);
    return [lat + dLat, lng + dLng];
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function initMap(panel) {
    var el = $("[data-map]", panel);
    var dataEl = $("[data-map-places]", panel);
    if (!el || !dataEl) return;
    var places;
    try { places = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var hl = el.getAttribute("data-map-hl") || "zh-CN";
    var openLabel = el.getAttribute("data-open-label") || "Google Maps";
    var chips = $$("[data-city]", panel);
    var resetBtn = $("[data-map-reset]", panel);

    loadLeaflet(el.getAttribute("data-leaflet-css"), el.getAttribute("data-leaflet-js")).then(function (L) {
      if (!el.isConnected) return;
      var map = L.map(el, { zoomControl: true, scrollWheelZoom: true, attributionControl: true });
      L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&scale=2&hl=" + encodeURIComponent(hl), {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 18,
        attribution: 'Map data &copy; <a href="https://maps.google.com/" target="_blank" rel="noopener">Google</a>',
      }).addTo(map);

      var markers = {};
      var coords = [];
      function selectChip(slug) {
        chips.forEach(function (btn) {
          if (btn.getAttribute("data-city") === slug) btn.setAttribute("aria-pressed", "true");
          else btn.removeAttribute("aria-pressed");
        });
      }

      places.forEach(function (p) {
        var ll = p.wgs84 ? [p.lat, p.lng] : toGcj02(p.lat, p.lng);
        coords.push(ll);
        var icon = L.divIcon({
          className: "map-marker" + (p.home ? " is-home" : ""),
          html: '<span class="map-dot"></span>',
          iconSize: p.home ? [22, 22] : [14, 14],
          iconAnchor: p.home ? [11, 11] : [7, 7],
          popupAnchor: [0, p.home ? -10 : -7],
        });
        var popup =
          '<div class="map-pop">' +
          '<div class="map-pop-head"><strong>' + escHtml(p.name) + "</strong><span>" + escHtml(p.region) + "</span></div>" +
          '<div class="map-pop-meta">' + escHtml(p.meta) + "</div>" +
          '<a class="map-pop-link" href="' + escHtml(p.gmaps) + '" target="_blank" rel="noopener" data-no-tab>' + escHtml(openLabel) + " ↗</a>" +
          "</div>";
        var marker = L.marker(ll, { icon: icon, title: p.name, zIndexOffset: p.home ? 400 : 0 }).addTo(map).bindPopup(popup, { closeButton: false, offset: [0, -2] });
        marker.on("click", function () { selectChip(p.slug); });
        markers[p.slug] = { marker: marker, ll: ll };
      });

      var bounds = L.latLngBounds(coords);
      function fitAll() {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 7 });
      }
      fitAll();

      map.on("popupclose", function () { selectChip(null); });

      chips.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var slug = btn.getAttribute("data-city");
          var entry = markers[slug];
          if (!entry) return;
          selectChip(slug);
          var rect = el.getBoundingClientRect();
          if (rect.top < 44 || rect.bottom > window.innerHeight) {
            el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "nearest" });
          }
          if (reduceMotion.matches) map.setView(entry.ll, 10);
          else map.flyTo(entry.ll, 10, { duration: 0.65 });
          entry.marker.openPopup();
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          map.closePopup();
          selectChip(null);
          fitAll();
        });
      }

      if ("ResizeObserver" in window) {
        var ro = new ResizeObserver(function () {
          if (!panel.hidden) map.invalidateSize();
        });
        ro.observe(el);
      }
      panel.__onShow = function () {
        requestAnimationFrame(function () {
          map.invalidateSize();
        });
      };
    }).catch(function () {});
  }

  // ---------- in-page tabs (wide screens) ----------
  var tabsEl = $("[data-tabs]");
  var panelsEl = $("[data-panels]");
  var first = $("[data-panel]");
  var langSwitch = $("[data-lang-switch]");
  var active = first ? first.getAttribute("data-panel") : HOME;
  var MAX_TABS = 12;
  var cache = {};
  var svgUid = 0;

  function uniqueSvg(html) {
    if (!html) return "";
    var map = {};
    return html.replace(/\b(id="|url\(#)(kis[a-z0-9]+-[^")]+)/g, function (_, pre, id) {
      if (!map[id]) map[id] = "kit" + (++svgUid);
      return pre + map[id];
    });
  }
  function tplSvg(name) {
    var t = $('template[data-tpl="' + name + '"]');
    return t ? uniqueSvg(t.innerHTML) : "";
  }
  function dedupeSvgIds(el) {
    $$("svg [id]", el).forEach(function (node) {
      var oldId = node.id;
      if (!oldId || !document.getElementById(oldId)) return;
      var newId = "kip" + (++svgUid);
      node.id = newId;
      $$('[mask="url(#' + oldId + ')"], [clip-path="url(#' + oldId + ')"]', el).forEach(function (ref) {
        if (ref.getAttribute("mask") === "url(#" + oldId + ")") ref.setAttribute("mask", "url(#" + newId + ")");
        if (ref.getAttribute("clip-path") === "url(#" + oldId + ")") ref.setAttribute("clip-path", "url(#" + newId + ")");
      });
    });
  }

  var sideItemFor = function (url) { return $('.side-item[href="' + url + '"]'); };
  var iconFor = function (url) {
    var a = sideItemFor(url);
    var icon = a && $(".icon", a);
    if (icon) return uniqueSvg(icon.outerHTML);
    if (/\/projects\/$/.test(url)) return tplSvg("projects");
    if (/\/writing\/$/.test(url)) return tplSvg("writing");
    if (/\/photography\/$/.test(url)) return tplSvg("photography");
    if (/\/tools\/$/.test(url)) return tplSvg("tools");
    if (/\/map\/$/.test(url)) return tplSvg("map");
    if (/\/music\/$/.test(url)) return tplSvg("music");
    return "";
  };
  var cleanTitle = function (s) { return (s || "").replace(/ · Jeffery Ho$/, ""); };

  var tabs = (store("session", "v2-tabs") || []).filter(function (t) { return t && t.url && t.url !== HOME; });
  if (active !== HOME && !tabs.some(function (t) { return t.url === active; })) {
    tabs.push({ url: active, title: cleanTitle(first.getAttribute("data-title")) });
  }

  function save() {
    store("session", "v2-tabs", tabs);
  }

  function tabEl(url) {
    return $$(".tab", tabsEl).filter(function (t) { return t.getAttribute("data-tab") === url; })[0];
  }
  function panelEl(url) {
    return $$("[data-panel]", panelsEl).filter(function (p) { return p.getAttribute("data-panel") === url; })[0];
  }

  function syncLangSwitch() {
    if (!langSwitch) return;
    var otherBase = langSwitch.getAttribute("data-other-base") || "/";
    if (active === HOME) {
      langSwitch.href = otherBase;
    } else if (active.indexOf(HOME) === 0 && /^((projects|writing|photography|tools|map|music)\/)$/.test(active.slice(HOME.length))) {
      langSwitch.href = otherBase + active.slice(HOME.length);
    } else {
      langSwitch.href = otherBase;
    }
  }

  function renderTabs() {
    $$(".tab:not(.tab-home)", tabsEl).forEach(function (t) { t.remove(); });
    tabs.forEach(function (t) {
      var div = document.createElement("div");
      div.className = "tab";
      div.setAttribute("role", "presentation");
      div.setAttribute("data-tab", t.url);
      var a = document.createElement("a");
      a.className = "tab-link";
      a.href = t.url;
      a.innerHTML = iconFor(t.url);
      var span = document.createElement("span");
      span.textContent = t.title;
      a.appendChild(span);
      a.title = t.title;
      var close = document.createElement("button");
      close.type = "button";
      close.className = "tab-close";
      close.setAttribute("aria-label", tabsEl.getAttribute("data-close-label") || "Close");
      close.innerHTML = tplSvg("close");
      div.appendChild(a);
      div.appendChild(close);
      tabsEl.appendChild(div);
    });
    markActive();
  }

  function sectionOf(url) {
    if (/\/projects\/(polaris|recap)\/$/.test(url)) return null;
    if (/\/(writing|about)\/.+/.test(url)) return "writing";
    if (/\/projects\/.+/.test(url)) return "projects";
    if (/\/photography\/.+/.test(url)) return "photography";
    return null;
  }

  function markActive() {
    $$(".tab", tabsEl).forEach(function (t) {
      if (t.getAttribute("data-tab") === active) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    $$(".side-item[aria-current]").forEach(function (a) { a.removeAttribute("aria-current"); });
    var item = sideItemFor(active);
    if (item) item.setAttribute("aria-current", "page");
    var sec = sectionOf(active);
    $$(".side-primary[data-section-key]").forEach(function (a) {
      if (sec && a.getAttribute("data-section-key") === sec) a.setAttribute("data-in-section", "");
      else a.removeAttribute("data-in-section");
    });
    syncLangSwitch();
    var t = tabEl(active);
    if (t && t.scrollIntoView) t.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function fetchPage(url) {
    if (!cache[url]) {
      cache[url] = fetch(url, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      });
      cache[url].catch(function () { delete cache[url]; });
    }
    return cache[url];
  }

  function load(url) {
    var holder = document.createElement("main");
    holder.className = "panel loading";
    holder.setAttribute("data-panel", url);
    panelsEl.appendChild(holder);
    return fetchPage(url).then(
      function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var nextCss = doc.querySelector('link[rel="stylesheet"][href*="/assets/site.css"]');
        var curCss = $('link[rel="stylesheet"][href*="/assets/site.css"]', document.head);
        if (nextCss && curCss && nextCss.getAttribute("href") !== curCss.getAttribute("href")) {
          curCss.setAttribute("href", nextCss.getAttribute("href"));
        }
        var src = doc.querySelector("[data-panel]");
        if (!src) throw new Error("no panel");
        var panel = document.importNode(src, true);
        panel.setAttribute("data-panel", url);
        panel.hidden = holder.hidden;
        dedupeSvgIds(panel);
        holder.replaceWith(panel);
        initPanel(panel);
        var t = tabs.filter(function (x) { return x.url === url; })[0];
        var title = cleanTitle(panel.getAttribute("data-title"));
        if (t && t.title !== title) {
          t.title = title;
          save();
          renderTabs();
        }
        if (active === url) {
          document.title = panel.getAttribute("data-title");
          syncShareMeta(panel);
        }
        return panel;
      },
      function () {
        location.href = url;
      }
    );
  }

  function activate(url, how, hash) {
    active = url;
    var panel = panelEl(url);
    $$("[data-panel]", panelsEl).forEach(function (p) { p.hidden = p !== panel; });
    var ready = panel ? Promise.resolve(panel) : load(url);
    if (panel) {
      document.title = panel.getAttribute("data-title") || document.title;
      syncShareMeta(panel);
      if (panel.__onShow) panel.__onShow();
    }
    setShareOpen(false);
    if (how === "push" && location.pathname + location.hash !== url + (hash || "")) history.pushState({ url: url }, "", url + (hash || ""));
    if (how === "replace") history.replaceState({ url: url }, "", url);
    markActive();
    save();
    if (hash) {
      ready.then(function (p) {
        var target = p && p.querySelector(decodeURIComponent(hash));
        if (target) target.scrollIntoView();
      });
    }
  }

  function open(url, how, title, hash) {
    if (url === HOME) return activate(HOME, how, hash);
    if (!tabs.some(function (t) { return t.url === url; })) {
      tabs.push({ url: url, title: title || url });
      while (tabs.length > MAX_TABS) {
        var drop = tabs.filter(function (t) { return t.url !== active; })[0];
        tabs.splice(tabs.indexOf(drop), 1);
        var p = panelEl(drop.url);
        if (p) p.remove();
      }
      renderTabs();
    }
    activate(url, how, hash);
  }

  function close(url) {
    var i = tabs.map(function (t) { return t.url; }).indexOf(url);
    if (i < 0) return;
    tabs.splice(i, 1);
    var p = panelEl(url);
    if (p) p.remove();
    renderTabs();
    if (url === active) {
      var next = tabs[i] || tabs[i - 1];
      activate(next ? next.url : HOME, "replace");
    } else {
      save();
    }
  }

  function linkTitle(a) {
    var custom = a.getAttribute("data-tab-title");
    if (custom) return custom;
    var el = $(".side-label, .card-title, .item-title", a) || $("span", a);
    return (el ? el.textContent : a.textContent).trim();
  }

  if (tabsEl && panelsEl && first) {
    initPanel(first);
    renderTabs();
    save();
    history.replaceState({ url: active }, "", location.href);

    document.addEventListener("click", function (e) {
      var closeBtn = e.target.closest && e.target.closest(".tab-close");
      if (closeBtn) {
        e.preventDefault();
        close(closeBtn.parentNode.getAttribute("data-tab"));
        return;
      }
      if (!desktop.matches) {
        if (e.target.closest && e.target.closest(".side a")) setDrawer(false);
        return;
      }
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-no-tab")) return;
      if (a.origin !== location.origin || !isSitePage(a.pathname)) return;
      if (a.hash && a.pathname === active) return;
      e.preventDefault();
      open(a.pathname, "push", linkTitle(a), a.hash);
    });

    // Middle-click closes a tab.
    tabsEl.addEventListener("auxclick", function (e) {
      var t = e.target.closest(".tab");
      if (e.button === 1 && t && !t.classList.contains("tab-home")) {
        e.preventDefault();
        close(t.getAttribute("data-tab"));
      }
    });
    tabsEl.addEventListener("mousedown", function (e) {
      if (e.button === 1 && e.target.closest(".tab:not(.tab-home)")) e.preventDefault();
    });

    window.addEventListener("popstate", function () {
      var url = location.pathname;
      if (url === active) return;
      if (url === HOME || tabs.some(function (t) { return t.url === url; })) activate(url, null, location.hash);
      else open(url, null, url, location.hash);
    });
  }

  // ---------- prefetch on hover / touch ----------
  var hoverTimer;
  document.addEventListener(
    "mouseover",
    function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.origin !== location.origin || !isSitePage(a.pathname) || a.hasAttribute("data-no-tab")) return;
      if (a.pathname === active || panelEl(a.pathname)) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { fetchPage(a.pathname); }, 80);
    },
    { passive: true }
  );
  var prefetched = {};
  document.addEventListener(
    "touchstart",
    function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.origin !== location.origin || !isSitePage(a.pathname) || prefetched[a.pathname]) return;
      prefetched[a.pathname] = true;
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.href = a.pathname;
      document.head.appendChild(link);
    },
    { passive: true }
  );

  // ---------- visitor badge (Figma-style multiplayer presence, status & chat) ----------
  var visitorWrap = $("[data-visitor]");
  if (visitorWrap) {
    var visitorBtn = $("[data-visitor-btn]", visitorWrap);
    var visitorPop = $("[data-visitor-pop]", visitorWrap);
    var visitorTitle = $("[data-visitor-title]", visitorWrap);
    var visitorWelcome = $("[data-visitor-welcome]", visitorWrap);
    var nameEditBtn = $("[data-name-edit]", visitorWrap);
    var nameTextEl = $("[data-visitor-name]", visitorWrap);
    var nameInput = $("[data-name-input]", visitorWrap);
    var visitorOnline = $("[data-visitor-online]", visitorWrap);
    var visitorSelfEl = $("[data-visitor-self]", visitorWrap);
    var visitorPeersWrap = $("[data-peers-wrap]", visitorWrap);
    var visitorPeersEl = $("[data-visitor-peers]", visitorWrap);
    var peerPopEl = $("[data-peer-pop]", visitorWrap);
    var visitorImgs = $$("[data-visitor-img]", visitorWrap);
    var visitorPicker = $("[data-visitor-picker]", visitorWrap);
    var visitorRecentWrap = $("[data-visitor-recent]", visitorWrap);
    var visitorRecentList = $("[data-visitor-recent-list]", visitorWrap);
    var recentCountEl = $("[data-recent-count]", visitorWrap);
    var recentFilterBtns = $$("[data-recent-range]", visitorWrap);
    var statusTriggerBtn = $("[data-status-trigger]", visitorWrap);
    var statusMenu = $("[data-status-menu]", visitorWrap);
    var statusBtns = $$("[data-status-opt]", visitorWrap);
    var tabBtns = $$("[data-visitor-tab]", visitorWrap);
    var panes = $$("[data-visitor-pane]", visitorWrap);
    var unreadDot = $("[data-visitor-unread]", visitorWrap);
    var dmBar = $("[data-dm-bar]", visitorWrap);
    var chatPeerEl = $("[data-chat-peer]", visitorWrap);
    var chatCloseBtn = $("[data-chat-close]", visitorWrap);
    var chatList = $("[data-visitor-chat-list]", visitorWrap);
    var chatForm = $("[data-visitor-chat-form]", visitorWrap);
    var chatInput = $("[data-visitor-chat-input]", visitorWrap);
    var chatSendBtn = $("[data-visitor-chat-send]", visitorWrap);

    var VISITOR_AVATAR_COUNT = 81;
    var AVATAR_VER = "6";
    var NICK_VERB_ZH = [
      "飞翔的", "打盹的", "冲浪的", "跳舞的", "散步的", "发呆的",
      "奔跑的", "潜水的", "画画的", "唱歌的", "滑冰的", "爬树的",
      "探险的", "看海的", "追风的", "微笑的", "偷瞄的", "跳跃的",
      "写诗的", "晒太阳的", "喝咖啡的", "听歌的", "漫游的", "打滚的",
    ];
    var NICK_ANIMAL_ZH = [
      "企鹅", "橘猫", "水豚", "小狐狸", "海獭", "柴犬",
      "松鼠", "考拉", "浣熊", "小鹿", "白鲸", "猫头鹰",
      "刺猬", "柯基", "熊猫", "布偶猫", "小鲸鱼", "海豚",
      "仓鼠", "小熊猫", "羊驼", "火烈鸟", "树懒", "海豹",
    ];
    var NICK_VERB_EN = [
      "Flying", "Napping", "Surfing", "Dancing", "Strolling", "Daydreaming",
      "Running", "Diving", "Sketching", "Singing", "Skating", "Climbing",
      "Exploring", "Seaside", "Breezing", "Smiling", "Peeking", "Leaping",
      "Writing", "Sunbathing", "Sipping", "Grooving", "Wandering", "Rolling",
    ];
    var NICK_ANIMAL_EN = [
      "Penguin", "Cat", "Capybara", "Fox", "Otter", "Shiba",
      "Squirrel", "Koala", "Raccoon", "Deer", "Beluga", "Owl",
      "Hedgehog", "Corgi", "Panda", "Ragdoll", "Whale", "Dolphin",
      "Hamster", "Red Panda", "Alpaca", "Flamingo", "Sloth", "Seal",
    ];
    var isZhVisitor = /^zh/i.test(visitorWrap.getAttribute("data-locale") || "");

    function nicknameOf(num) {
      var n = parseInt(num, 10);
      if (!isFinite(n) || n <= 0) return "";
      var h = Math.imul(n ^ 0x9e3779b1, 0x85ebca6b) >>> 0;
      var verbIdx = h % NICK_VERB_ZH.length;
      var animalIdx = ((h >>> 8) + n * 7) % NICK_ANIMAL_ZH.length;
      return isZhVisitor
        ? NICK_VERB_ZH[verbIdx] + NICK_ANIMAL_ZH[animalIdx]
        : NICK_VERB_EN[verbIdx] + " " + NICK_ANIMAL_EN[animalIdx];
    }

    var currentVisitorNumber = null;
    var currentAvatarId = null;
    var customNickname = (function () {
      var saved = store("local", "v2-visitor-name");
      return typeof saved === "string" ? cleanNickname(saved) : "";
    })();
    var lastOnlineCount = 0;
    var latestActivePeers = [];
    var isOwner = false;
    var recentVisitors = [];
    var recentTotalCount = 0;
    var recentRange = "all";
    var recentCache = {};
    var peerCloseTimer = null;

    function cleanNickname(raw) {
      if (typeof raw !== "string") return "";
      var s = raw.replace(/\s+/g, " ").trim();
      return Array.from(s).slice(0, 12).join("");
    }

    function displayNickname(num, override) {
      var custom = cleanNickname(override);
      if (custom) return custom;
      if (num === currentVisitorNumber && customNickname) return customNickname;
      return nicknameOf(num);
    }
    var currentStatus = (function () {
      var saved = store("local", "v2-visitor-status");
      return saved === "chat" || saved === "offline" ? saved : "online";
    })();
    var activeTab = null;
    var pickerRendered = false;
    var pinned = false;
    var hoverCloseTimer = null;
    var toastTimer = null;
    var toastLeaveTimer = null;
    var enterTimer = null;

    var ws = null;
    var selfSessionId = null;
    var reconnectDelay = 2000;
    var reconnectTimer = null;
    var pingTimer = null;
    var dmThreads = {};
    var dmUnread = {};
    var activePeerId = null;

    function validAvatarId(id) {
      var n = parseInt(id, 10);
      return isFinite(n) && n >= 1 && n <= VISITOR_AVATAR_COUNT ? n : null;
    }

    function avatarUrl(id) {
      return "/icons/visitors/" + (validAvatarId(id) || 1) + ".png?v=" + AVATAR_VER;
    }

    function sendWs(obj) {
      if (ws && ws.readyState === 1) {
        try { ws.send(JSON.stringify(obj)); } catch (e) {}
      }
    }

    function setStatusMenuOpen(open) {
      if (!statusMenu || !statusTriggerBtn) return;
      statusMenu.hidden = !open;
      statusTriggerBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function applyStatus(status, persist, notifyWs) {
      var s = status === "chat" || status === "offline" ? status : "online";
      currentStatus = s;
      visitorWrap.setAttribute("data-status", s);
      if (statusTriggerBtn) {
        var name = visitorWrap.getAttribute("data-status-" + s) || s;
        var hint = visitorWrap.getAttribute("data-status-hint") || "";
        statusTriggerBtn.setAttribute("aria-label", name + hint);
        statusTriggerBtn.setAttribute("title", name + hint);
      }
      statusBtns.forEach(function (btn) {
        btn.setAttribute("aria-checked", btn.getAttribute("data-status-opt") === s ? "true" : "false");
      });
      if (persist) store("local", "v2-visitor-status", s);
      if (notifyWs) sendWs({ type: "set_status", status: s });
    }
    applyStatus(currentStatus, false, false);

    function setActiveTab(name, allowToggle) {
      var next = name === "chat" || name === "avatar" ? name : null;
      if (allowToggle && next && activeTab === next) next = null;
      activeTab = next;
      if (activeTab) visitorWrap.setAttribute("data-pane", activeTab);
      else visitorWrap.removeAttribute("data-pane");
      tabBtns.forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-visitor-tab") === activeTab ? "true" : "false");
      });
      panes.forEach(function (pane) {
        pane.hidden = pane.getAttribute("data-visitor-pane") !== activeTab;
      });
      if (activeTab === "avatar") ensurePicker();
      if (activeTab === "chat") {
        if (activePeerId) delete dmUnread[activePeerId];
        syncUnreadIndicator();
        renderChat();
      }
    }

    function clearToast() {
      clearTimeout(toastTimer);
      clearTimeout(toastLeaveTimer);
      visitorWrap.removeAttribute("data-toast");
    }

    function playVisitorEnter() {
      if (store("session", "v2-visitor-greeted")) return;
      store("session", "v2-visitor-greeted", 1);

      if (!reduceMotion.matches) {
        visitorWrap.setAttribute("data-enter", "");
        clearTimeout(enterTimer);
        enterTimer = setTimeout(function () {
          visitorWrap.removeAttribute("data-enter");
        }, 950);
      }

      if (pinned || !visitorPop || !visitorPop.hidden) return;
      visitorWrap.setAttribute("data-toast", "show");
      visitorPop.hidden = false;
      toastTimer = setTimeout(function () {
        if (pinned || visitorWrap.hasAttribute("data-open")) return;
        if (reduceMotion.matches) {
          clearToast();
          visitorPop.hidden = true;
          return;
        }
        visitorWrap.setAttribute("data-toast", "leaving");
        toastLeaveTimer = setTimeout(function () {
          if (pinned || visitorWrap.hasAttribute("data-open")) return;
          clearToast();
          visitorPop.hidden = true;
        }, 220);
      }, 3600);
    }

    function applyAvatar(id) {
      var valid = validAvatarId(id);
      if (!valid) return;
      currentAvatarId = valid;
      var src = avatarUrl(valid);
      visitorImgs.forEach(function (img) {
        if (img.getAttribute("src") !== src) img.setAttribute("src", src);
      });
      if (visitorPicker) {
        $$(".visitor-opt", visitorPicker).forEach(function (opt) {
          opt.setAttribute("aria-pressed", Number(opt.getAttribute("data-avatar-id")) === valid ? "true" : "false");
        });
      }
    }

    function selectAvatar(id) {
      var valid = validAvatarId(id);
      if (!valid) return;
      applyAvatar(valid);
      store("local", "v2-visitor-avatar", valid);
      var cached = store("session", "v2-visitor") || {};
      cached.avatarId = valid;
      store("session", "v2-visitor", cached);
      sendWs({ type: "set_avatar", avatarId: valid });
      fetch("/api/visitor/avatar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarId: valid }),
      }).catch(function () {});
    }

    function ensurePicker() {
      if (pickerRendered || !visitorPicker) return;
      pickerRendered = true;
      var labelPrefix = visitorWrap.getAttribute("data-avatar-option") || "Avatar";
      var frag = document.createDocumentFragment();
      for (var i = 1; i <= VISITOR_AVATAR_COUNT; i++) {
        var opt = document.createElement("button");
        opt.type = "button";
        opt.className = "visitor-opt";
        opt.setAttribute("data-avatar-id", String(i));
        opt.setAttribute("aria-label", labelPrefix + " " + i);
        opt.setAttribute("aria-pressed", currentAvatarId === i ? "true" : "false");
        var img = document.createElement("img");
        img.src = avatarUrl(i);
        img.alt = "";
        img.width = 48;
        img.height = 48;
        img.loading = "lazy";
        img.decoding = "async";
        opt.appendChild(img);
        frag.appendChild(opt);
      }
      visitorPicker.appendChild(frag);
    }

    function renderVisitorSubline() {
      if (!visitorOnline) return;
      if (currentVisitorNumber) {
        var locale = visitorWrap.getAttribute("data-locale") || "en";
        var prefix = visitorWrap.getAttribute("data-greeting-prefix") || "You're visitor No.";
        var suffix = visitorWrap.getAttribute("data-greeting-suffix") || "";
        visitorOnline.textContent = prefix + currentVisitorNumber.toLocaleString(locale) + suffix;
        visitorOnline.hidden = false;
      } else {
        visitorOnline.hidden = true;
      }
    }

    function createNoBadge(num) {
      var badge = document.createElement("span");
      badge.className = "visitor-no-badge";
      badge.textContent = "No." + num;
      return badge;
    }

    function statusLabel(s) {
      return visitorWrap.getAttribute("data-status-" + (s || "online")) || s || "online";
    }

    function hidePeerPop() {
      if (peerPopEl) peerPopEl.hidden = true;
    }

    function isSelfPeer(peer) {
      if (!peer) return false;
      if (selfSessionId && peer.sessionId === selfSessionId) return true;
      return currentVisitorNumber && peer.visitorNumber === currentVisitorNumber;
    }

    function otherOnlinePeers() {
      return latestActivePeers.filter(function (p) { return !isSelfPeer(p); });
    }

    function syncUnreadIndicator() {
      renderPeers(latestActivePeers);
    }

    function openChatWith(peerSessionId) {
      hidePeerPop();
      pinned = true;
      setVisitorOpen(true);
      if (peerSessionId) {
        activePeerId = peerSessionId;
        delete dmUnread[peerSessionId];
        syncUnreadIndicator();
      } else {
        var others = otherOnlinePeers();
        if (!activePeerId || !others.some(function (p) { return p.sessionId === activePeerId; })) {
          activePeerId = others.length ? others[0].sessionId : null;
        }
        if (activePeerId) {
          delete dmUnread[activePeerId];
          syncUnreadIndicator();
        }
      }
      setActiveTab("chat", false);
      renderChat();
      if (chatInput && !chatInput.disabled) chatInput.focus();
    }

    function showPeerCard(peer) {
      if (!peerPopEl || !peer) return;
      clearTimeout(peerCloseTimer);
      if (!pinned) setVisitorOpen(false);
      peerPopEl.textContent = "";

      var head = document.createElement("div");
      head.className = "visitor-peer-card-head";

      var avWrap = document.createElement("span");
      avWrap.className = "visitor-peer-card-avatar";
      var img = document.createElement("img");
      img.src = avatarUrl(peer.avatarId);
      img.alt = "";
      img.width = 36;
      img.height = 36;
      avWrap.appendChild(img);
      var dot = document.createElement("span");
      dot.className = "visitor-peer-dot";
      if (peer.status === "chat") dot.style.background = "#0D99FF";
      else if (peer.status === "offline") dot.style.background = "#8E9299";
      avWrap.appendChild(dot);
      head.appendChild(avWrap);

      var info = document.createElement("div");
      info.className = "visitor-peer-card-info";
      var nick = displayNickname(peer.visitorNumber, peer.nickname);
      var nameEl = document.createElement("p");
      nameEl.className = "visitor-peer-card-name";
      nameEl.textContent = nick || ("#" + peer.visitorNumber);
      info.appendChild(nameEl);

      var meta = document.createElement("p");
      meta.className = "visitor-peer-card-meta";
      meta.appendChild(document.createTextNode(statusLabel(peer.status)));
      meta.appendChild(createNoBadge(peer.visitorNumber));
      info.appendChild(meta);
      head.appendChild(info);
      peerPopEl.appendChild(head);

      var chatBtn = document.createElement("button");
      chatBtn.type = "button";
      chatBtn.className = "visitor-primary-btn";
      chatBtn.textContent = visitorWrap.getAttribute("data-action-chat") || "Chat";
      chatBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        openChatWith(peer.sessionId);
      });
      peerPopEl.appendChild(chatBtn);
      peerPopEl.hidden = false;
    }

    function showPeersOverview() {
      if (!peerPopEl) return;
      clearTimeout(peerCloseTimer);
      if (!pinned) setVisitorOpen(false);
      peerPopEl.textContent = "";

      var head = document.createElement("p");
      head.className = "visitor-peer-list-head";
      head.textContent = lastOnlineCount + (visitorWrap.getAttribute("data-online-suffix") || " online");
      peerPopEl.appendChild(head);

      var list = document.createElement("div");
      list.className = "visitor-peer-list";
      latestActivePeers.forEach(function (peer) {
        var isSelf = isSelfPeer(peer);
        var row = document.createElement(isSelf ? "div" : "button");
        if (!isSelf) row.type = "button";
        row.className = "visitor-peer-list-row" + (isSelf ? " is-self" : "");
        var img = document.createElement("img");
        img.src = avatarUrl(peer.avatarId);
        img.alt = "";
        img.width = 22;
        img.height = 22;
        row.appendChild(img);
        var nm = document.createElement("span");
        nm.className = "visitor-peer-list-name";
        nm.textContent = displayNickname(peer.visitorNumber, peer.nickname);
        row.appendChild(nm);
        var st = document.createElement("span");
        st.className = "visitor-peer-list-state";
        if (dmUnread[peer.sessionId] > 0) {
          var lud = document.createElement("span");
          lud.className = "visitor-dm-chip-dot";
          st.appendChild(lud);
        }
        var sd = document.createElement("span");
        sd.className = "visitor-sdot is-" + (peer.status || "online");
        st.appendChild(sd);
        st.appendChild(document.createTextNode(statusLabel(peer.status)));
        row.appendChild(st);
        if (!isSelf) {
          row.addEventListener("click", function (e) {
            e.stopPropagation();
            openChatWith(peer.sessionId);
          });
        }
        list.appendChild(row);
      });
      peerPopEl.appendChild(list);
      peerPopEl.hidden = false;
    }

    function formatRelativeTime(iso) {
      if (!iso) return "";
      var ts = Date.parse(iso);
      if (!isFinite(ts)) return "";
      var diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diffSec < 60) return isZhVisitor ? "刚刚" : "Just now";
      var diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return isZhVisitor ? diffMin + " 分钟前" : diffMin + "m ago";
      var diffHour = Math.floor(diffMin / 60);
      if (diffHour < 24) return isZhVisitor ? diffHour + " 小时前" : diffHour + "h ago";
      var diffDay = Math.floor(diffHour / 24);
      if (diffDay < 30) {
        return isZhVisitor
          ? diffDay + " 天前"
          : diffDay + (diffDay === 1 ? " day ago" : " days ago");
      }
      var diffMonth = Math.floor(diffDay / 30);
      if (diffMonth < 12) {
        return isZhVisitor
          ? diffMonth + " 个月前"
          : diffMonth + (diffMonth === 1 ? " month ago" : " months ago");
      }
      var diffYear = Math.floor(diffDay / 365);
      return isZhVisitor
        ? diffYear + " 年前"
        : diffYear + (diffYear === 1 ? " year ago" : " years ago");
    }

    function renderRecentVisitors() {
      if (!visitorRecentWrap || !visitorRecentList) return;
      if (!isOwner || !currentVisitorNumber) {
        visitorRecentWrap.hidden = true;
        visitorRecentList.textContent = "";
        return;
      }

      visitorRecentWrap.hidden = false;
      if (recentCountEl) {
        var locale = visitorWrap.getAttribute("data-locale") || "en";
        recentCountEl.textContent = Number(recentTotalCount || 0).toLocaleString(locale);
      }
      recentFilterBtns.forEach(function (btn) {
        btn.setAttribute("aria-selected", btn.getAttribute("data-recent-range") === recentRange ? "true" : "false");
      });

      var items = recentVisitors.filter(function (v) {
        return v && v.visitorNumber && v.visitorNumber !== currentVisitorNumber;
      });
      visitorRecentList.textContent = "";
      if (!items.length) {
        var empty = document.createElement("p");
        empty.className = "visitor-recent-empty";
        empty.textContent = visitorWrap.getAttribute("data-recent-empty") || "No other visitors in this range";
        visitorRecentList.appendChild(empty);
        return;
      }

      var onlineByNum = {};
      otherOnlinePeers().forEach(function (p) {
        onlineByNum[p.visitorNumber] = p;
      });

      var frag = document.createDocumentFragment();
      items.forEach(function (v) {
        var livePeer = onlineByNum[v.visitorNumber] || null;
        var row = document.createElement(livePeer ? "button" : "div");
        if (livePeer) row.type = "button";
        row.className = "visitor-recent-row" + (livePeer ? " is-online" : "");

        var av = document.createElement("span");
        av.className = "visitor-recent-av";
        var img = document.createElement("img");
        img.src = avatarUrl(livePeer ? livePeer.avatarId : v.avatarId);
        img.alt = "";
        img.width = 28;
        img.height = 28;
        img.loading = "lazy";
        img.decoding = "async";
        av.appendChild(img);
        if (livePeer) {
          var dot = document.createElement("span");
          dot.className = "visitor-peer-dot";
          if (livePeer.status === "chat") dot.style.background = "#0D99FF";
          av.appendChild(dot);
        }
        row.appendChild(av);

        var info = document.createElement("div");
        info.className = "visitor-recent-info";
        var top = document.createElement("div");
        top.className = "visitor-recent-top";
        var nm = document.createElement("span");
        nm.className = "visitor-recent-name";
        nm.textContent = displayNickname(v.visitorNumber, livePeer ? livePeer.nickname : v.nickname);
        top.appendChild(nm);
        top.appendChild(createNoBadge(v.visitorNumber));
        info.appendChild(top);

        var sub = document.createElement("p");
        sub.className = "visitor-recent-time" + (livePeer ? " is-" + (livePeer.status || "online") : "");
        sub.textContent = livePeer ? statusLabel(livePeer.status) : formatRelativeTime(v.lastSeenAt);
        info.appendChild(sub);
        row.appendChild(info);

        if (livePeer) {
          row.addEventListener("click", function (e) {
            e.stopPropagation();
            openChatWith(livePeer.sessionId);
          });
        }
        frag.appendChild(row);
      });
      visitorRecentList.appendChild(frag);
    }

    function loadRecentRange(range) {
      if (!isOwner) return;
      var r = range === "today" || range === "7d" || range === "30d" ? range : "all";
      recentRange = r;
      if (recentCache[r]) {
        recentVisitors = recentCache[r].visitors;
        recentTotalCount = recentCache[r].totalCount;
        renderRecentVisitors();
        return;
      }
      renderRecentVisitors();
      fetch("/api/visitors/recent?range=" + encodeURIComponent(r), { credentials: "same-origin", cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (!data || !Array.isArray(data.visitors)) return;
          recentCache[r] = { visitors: data.visitors, totalCount: Number(data.totalCount || 0) };
          if (recentRange === r) {
            recentVisitors = data.visitors;
            recentTotalCount = Number(data.totalCount || 0);
            renderRecentVisitors();
          }
        })
        .catch(function () {});
    }

    recentFilterBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = true;
        loadRecentRange(btn.getAttribute("data-recent-range"));
      });
    });

    function renderPeers(peers) {
      if (!Array.isArray(peers)) return;
      var activePeers = peers.filter(function (p) { return p.status !== "offline"; });
      latestActivePeers = activePeers;
      lastOnlineCount = activePeers.length;
      renderVisitorSubline();

      if (!visitorPeersEl || !visitorPeersWrap) return;
      var others = otherOnlinePeers();
      if (!others.length) {
        visitorPeersWrap.hidden = true;
        visitorPeersEl.textContent = "";
        hidePeerPop();
        activePeerId = null;
        renderRecentVisitors();
        if (activeTab === "chat") renderChat();
        return;
      }

      visitorPeersWrap.hidden = false;
      visitorPeersEl.textContent = "";
      var maxShow = 3;
      var shown = others.slice(0, maxShow);
      shown.forEach(function (peer) {
        var item = document.createElement("button");
        item.type = "button";
        item.className = "visitor-peer";
        item.setAttribute("data-peer-status", peer.status || "online");
        var peerNick = displayNickname(peer.visitorNumber, peer.nickname);
        item.setAttribute("aria-label", peerNick || ("#" + peer.visitorNumber));
        var img = document.createElement("img");
        img.className = "visitor-peer-img";
        img.src = avatarUrl(peer.avatarId);
        img.alt = "";
        img.width = 26;
        img.height = 26;
        img.decoding = "async";
        item.appendChild(img);
        var dot = document.createElement("span");
        dot.className = "visitor-peer-dot";
        item.appendChild(dot);
        if (dmUnread[peer.sessionId] > 0) {
          var udot = document.createElement("span");
          udot.className = "visitor-peer-unread";
          item.appendChild(udot);
        }
        item.addEventListener("pointerenter", function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          showPeerCard(peer);
        });
        item.addEventListener("click", function (e) {
          e.stopPropagation();
          showPeerCard(peer);
        });
        visitorPeersEl.appendChild(item);
      });
      if (others.length > maxShow) {
        var more = document.createElement("button");
        more.type = "button";
        more.className = "visitor-peer-more";
        more.textContent = "+" + (others.length - maxShow);
        more.setAttribute("aria-label", lastOnlineCount + (visitorWrap.getAttribute("data-online-suffix") || " online"));
        var hiddenHasUnread = others.slice(maxShow).some(function (p) { return dmUnread[p.sessionId] > 0; });
        if (hiddenHasUnread) {
          var mdot = document.createElement("span");
          mdot.className = "visitor-peer-unread";
          more.appendChild(mdot);
        }
        more.addEventListener("pointerenter", function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          showPeersOverview();
        });
        more.addEventListener("click", function (e) {
          e.stopPropagation();
          showPeersOverview();
        });
        visitorPeersEl.appendChild(more);
      }
      if (activePeerId && !others.some(function (p) { return p.sessionId === activePeerId; })) {
        activePeerId = others.length ? others[0].sessionId : null;
      } else if (!activePeerId && others.length) {
        activePeerId = others[0].sessionId;
      }
      renderRecentVisitors();
      if (activeTab === "chat") renderChat();
    }

    function renderChat() {
      if (!chatList) return;
      var others = otherOnlinePeers();
      if (activePeerId && !others.some(function (p) { return p.sessionId === activePeerId; })) {
        activePeerId = others.length ? others[0].sessionId : null;
      } else if (!activePeerId && others.length) {
        activePeerId = others[0].sessionId;
      }

      var activePeer = activePeerId
        ? others.find(function (p) { return p.sessionId === activePeerId; }) || null
        : null;

      if (chatPeerEl) {
        chatPeerEl.textContent = "";
        if (activePeer) {
          var avWrap = document.createElement("span");
          avWrap.className = "visitor-chat-peer-av";
          var pImg = document.createElement("img");
          pImg.src = avatarUrl(activePeer.avatarId);
          pImg.alt = "";
          pImg.width = 32;
          pImg.height = 32;
          avWrap.appendChild(pImg);
          var pDot = document.createElement("span");
          pDot.className = "visitor-peer-dot";
          if (activePeer.status === "chat") pDot.style.background = "#0D99FF";
          else if (activePeer.status === "offline") pDot.style.background = "#8E9299";
          avWrap.appendChild(pDot);
          chatPeerEl.appendChild(avWrap);

          var pInfo = document.createElement("div");
          pInfo.className = "visitor-chat-peer-info";
          var pName = document.createElement("p");
          pName.className = "visitor-chat-peer-name";
          pName.textContent = displayNickname(activePeer.visitorNumber, activePeer.nickname);
          pInfo.appendChild(pName);

          var pMeta = document.createElement("p");
          pMeta.className = "visitor-chat-peer-meta";
          pMeta.appendChild(document.createTextNode(statusLabel(activePeer.status)));
          pMeta.appendChild(createNoBadge(activePeer.visitorNumber));
          pInfo.appendChild(pMeta);
          chatPeerEl.appendChild(pInfo);
        } else {
          var fallback = document.createElement("p");
          fallback.className = "visitor-chat-peer-name";
          fallback.textContent = visitorWrap.getAttribute("data-action-chat") || "Chat";
          chatPeerEl.appendChild(fallback);
        }
      }

      if (dmBar) {
        dmBar.textContent = "";
        if (others.length > 1) {
          dmBar.hidden = false;
          others.forEach(function (peer) {
            var chip = document.createElement("button");
            chip.type = "button";
            chip.className = "visitor-dm-chip";
            chip.setAttribute("aria-pressed", peer.sessionId === activePeerId ? "true" : "false");
            var img = document.createElement("img");
            img.src = avatarUrl(peer.avatarId);
            img.alt = "";
            img.width = 18;
            img.height = 18;
            chip.appendChild(img);
            var nm = document.createElement("span");
            nm.textContent = displayNickname(peer.visitorNumber, peer.nickname);
            chip.appendChild(nm);
            if (dmUnread[peer.sessionId] > 0) {
              var udot = document.createElement("span");
              udot.className = "visitor-dm-chip-dot";
              chip.appendChild(udot);
            }
            chip.addEventListener("click", function (e) {
              e.stopPropagation();
              activePeerId = peer.sessionId;
              delete dmUnread[peer.sessionId];
              syncUnreadIndicator();
              renderChat();
              if (chatInput) chatInput.focus();
            });
            dmBar.appendChild(chip);
          });
        } else {
          dmBar.hidden = true;
        }
      }

      var canSend = Boolean(activePeerId);
      if (chatInput) chatInput.disabled = !canSend;
      if (chatSendBtn) chatSendBtn.disabled = !canSend;

      chatList.textContent = "";
      if (!others.length) {
        var none = document.createElement("p");
        none.className = "visitor-chat-empty";
        none.textContent = visitorWrap.getAttribute("data-chat-no-peers") || "No other visitors online";
        chatList.appendChild(none);
        return;
      }

      var msgs = (activePeerId && dmThreads[activePeerId]) ? dmThreads[activePeerId] : [];
      if (!msgs.length) {
        var empty = document.createElement("p");
        empty.className = "visitor-chat-empty";
        empty.textContent = visitorWrap.getAttribute("data-chat-empty") || "1-on-1 private chat";
        chatList.appendChild(empty);
        return;
      }
      var frag = document.createDocumentFragment();
      msgs.forEach(function (msg) {
        var row = document.createElement("div");
        row.className = "visitor-msg" + (msg.isSelf ? " is-self" : "");
        var img = document.createElement("img");
        img.className = "visitor-msg-avatar";
        img.src = avatarUrl(msg.avatarId);
        img.alt = "";
        img.width = 22;
        img.height = 22;
        img.decoding = "async";
        row.appendChild(img);
        var body = document.createElement("div");
        body.className = "visitor-msg-body";
        var who = document.createElement("span");
        who.className = "visitor-msg-who";
        var msgNick = displayNickname(msg.visitorNumber, msg.nickname);
        if (msgNick) who.appendChild(document.createTextNode(msgNick));
        who.appendChild(createNoBadge(msg.visitorNumber));
        body.appendChild(who);
        var txt = document.createElement("p");
        txt.className = "visitor-msg-text";
        txt.textContent = msg.text;
        body.appendChild(txt);
        row.appendChild(body);
        frag.appendChild(row);
      });
      chatList.appendChild(frag);
      chatList.scrollTop = chatList.scrollHeight;
    }

    function connectPresence() {
      if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
      var proto = location.protocol === "https:" ? "wss:" : "ws:";
      var initialStatus = document.hidden && currentStatus !== "offline" ? "offline" : currentStatus;
      var url = proto + "//" + location.host + "/api/presence?status=" + encodeURIComponent(initialStatus);
      try {
        ws = new WebSocket(url);
      } catch (e) {
        return;
      }

      ws.addEventListener("open", function () {
        reconnectDelay = 2000;
        clearInterval(pingTimer);
        pingTimer = setInterval(function () { sendWs({ type: "ping" }); }, 30000);
      });

      ws.addEventListener("message", function (ev) {
        var data;
        try { data = JSON.parse(ev.data); } catch (e) { return; }
        if (!data || !data.type) return;
        if (data.type === "init") {
          selfSessionId = data.selfSessionId || null;
          renderPeers(data.peers || []);
          renderChat();
        } else if (data.type === "presence") {
          renderPeers(data.peers || []);
        } else if (data.type === "dm" && data.message) {
          var isSelf = data.fromSessionId === selfSessionId;
          var peerId = isSelf ? data.toSessionId : data.fromSessionId;
          if (!peerId) return;
          if (!dmThreads[peerId]) dmThreads[peerId] = [];
          dmThreads[peerId].push({
            id: data.message.id,
            visitorNumber: data.message.visitorNumber,
            avatarId: data.message.avatarId,
            nickname: data.message.nickname,
            text: data.message.text,
            isSelf: isSelf,
          });
          if (dmThreads[peerId].length > 30) dmThreads[peerId].shift();
          var viewingThisThread =
            activeTab === "chat" &&
            !visitorPop.hidden &&
            !visitorWrap.hasAttribute("data-toast") &&
            activePeerId === peerId;
          if (!isSelf && !viewingThisThread) {
            dmUnread[peerId] = (dmUnread[peerId] || 0) + 1;
            if (!activePeerId) activePeerId = peerId;
            syncUnreadIndicator();
          }
          if (activeTab === "chat") renderChat();
        }
      });

      ws.addEventListener("close", function () {
        clearInterval(pingTimer);
        ws = null;
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(function () {
          reconnectDelay = Math.min(reconnectDelay * 2, 15000);
          connectPresence();
        }, reconnectDelay);
      });
    }

    function setVisitorOpen(open) {
      if (!visitorPop || !visitorBtn) return;
      clearToast();
      if (!open) setStatusMenuOpen(false);
      if (open && activeTab === "avatar") ensurePicker();
      visitorPop.hidden = !open;
      visitorBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        visitorWrap.setAttribute("data-open", "");
        if (activeTab === "chat" && unreadDot) unreadDot.hidden = true;
      } else {
        visitorWrap.removeAttribute("data-open");
      }
    }

    function refreshTitleDisplay() {
      if (!currentVisitorNumber) return;
      var locale = visitorWrap.getAttribute("data-locale") || "en";
      var welcomePrefix = visitorWrap.getAttribute("data-welcome-prefix") || "Welcome! ";
      var nick = displayNickname(currentVisitorNumber, customNickname);
      if (visitorWelcome) visitorWelcome.textContent = welcomePrefix;
      if (nameTextEl) nameTextEl.textContent = nick;
      if (nameEditBtn && (!nameInput || nameInput.hidden)) nameEditBtn.hidden = false;
      if (visitorBtn) {
        var subPrefix = visitorWrap.getAttribute("data-greeting-prefix") || "You're visitor No.";
        var subSuffix = visitorWrap.getAttribute("data-greeting-suffix") || "";
        var label = welcomePrefix + nick + " · " + subPrefix + currentVisitorNumber.toLocaleString(locale) + subSuffix;
        visitorBtn.setAttribute("aria-label", label);
        visitorBtn.removeAttribute("title");
      }
    }

    function saveCustomNickname(raw) {
      var next = cleanNickname(raw);
      customNickname = next;
      store("local", "v2-visitor-name", next);
      var cached = store("session", "v2-visitor") || {};
      cached.nickname = next || null;
      store("session", "v2-visitor", cached);
      refreshTitleDisplay();
      renderChat();
      sendWs({ type: "set_nickname", nickname: next });
      fetch("/api/visitor/nickname", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: next || null }),
      }).catch(function () {});
    }

    function closeNameEditor(commit) {
      if (!nameInput || nameInput.hidden) return;
      var val = nameInput.value;
      nameInput.hidden = true;
      if (nameEditBtn) nameEditBtn.hidden = false;
      if (commit) saveCustomNickname(val);
    }

    function applyVisitor(num, customAvatarId, serverNickname) {
      var n = parseInt(num, 10);
      if (!isFinite(n) || n <= 0) return;
      currentVisitorNumber = n;
      if (serverNickname !== undefined) {
        var cleaned = cleanNickname(serverNickname || "");
        if (cleaned) {
          customNickname = cleaned;
          store("local", "v2-visitor-name", cleaned);
        }
      }
      var defaultAvatar = (((n - 1) >>> 0) % VISITOR_AVATAR_COUNT) + 1;
      var preferred = validAvatarId(customAvatarId) || validAvatarId(store("local", "v2-visitor-avatar")) || defaultAvatar;
      visitorWrap.setAttribute("data-ready", "");
      applyAvatar(preferred);
      refreshTitleDisplay();
      renderVisitorSubline();
    }

    var savedLocalAvatar = validAvatarId(store("local", "v2-visitor-avatar"));
    if (savedLocalAvatar) applyAvatar(savedLocalAvatar);

    var cachedVisitor = store("session", "v2-visitor");
    if (cachedVisitor && cachedVisitor.visitorNumber) {
      applyVisitor(cachedVisitor.visitorNumber, cachedVisitor.avatarId, cachedVisitor.nickname);
    }

    fetch("/api/visitor", { credentials: "same-origin", cache: "no-store" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.visitorNumber) {
          if (validAvatarId(data.avatarId)) {
            store("local", "v2-visitor-avatar", data.avatarId);
          }
          var serverNick = cleanNickname(data.nickname || "");
          if (serverNick) {
            store("local", "v2-visitor-name", serverNick);
          }
          isOwner = Boolean(data.isOwner);
          if (isOwner && Array.isArray(data.recentVisitors)) {
            recentVisitors = data.recentVisitors;
            recentTotalCount = Number(
              data.recentTotalCount !== undefined ? data.recentTotalCount : data.recentVisitors.length
            );
            recentCache.all = { visitors: recentVisitors, totalCount: recentTotalCount };
          } else {
            recentVisitors = [];
            recentTotalCount = 0;
          }
          store("session", "v2-visitor", {
            visitorNumber: data.visitorNumber,
            avatarId: data.avatarId || null,
            nickname: serverNick || null,
          });
          applyVisitor(data.visitorNumber, data.avatarId, serverNick || undefined);
          renderRecentVisitors();
          playVisitorEnter();
          connectPresence();
        } else if (!cachedVisitor && visitorWelcome) {
          visitorWelcome.textContent = visitorWrap.getAttribute("data-unavailable") || "Welcome!";
        }
      })
      .catch(function () {
        if (!cachedVisitor && visitorWelcome) {
          visitorWelcome.textContent = visitorWrap.getAttribute("data-unavailable") || "Welcome!";
        }
      });

    if (nameEditBtn && nameInput) {
      nameEditBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = true;
        setStatusMenuOpen(false);
        nameEditBtn.hidden = true;
        nameInput.value = customNickname || nicknameOf(currentVisitorNumber);
        nameInput.hidden = false;
        nameInput.focus();
        nameInput.select();
      });
      nameInput.addEventListener("click", function (e) { e.stopPropagation(); });
      nameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          closeNameEditor(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeNameEditor(false);
        }
      });
      nameInput.addEventListener("blur", function () {
        closeNameEditor(true);
      });
    }

    if (statusTriggerBtn) {
      statusTriggerBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = true;
        setStatusMenuOpen(statusMenu ? statusMenu.hidden : false);
      });
    }

    statusBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = true;
        applyStatus(btn.getAttribute("data-status-opt"), true, true);
        setStatusMenuOpen(false);
      });
    });

    if (visitorPop) {
      visitorPop.addEventListener("click", function (e) {
        if (statusMenu && !statusMenu.hidden && !e.target.closest(".visitor-status-anchor")) {
          setStatusMenuOpen(false);
        }
      });
    }

    tabBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = true;
        setActiveTab(btn.getAttribute("data-visitor-tab"), true);
        if (activeTab === "chat" && chatInput) chatInput.focus();
      });
    });

    if (chatCloseBtn) {
      chatCloseBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = false;
        setActiveTab(null, false);
        setVisitorOpen(false);
      });
    }

    if (chatForm && chatInput) {
      chatForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!activePeerId) return;
        var text = chatInput.value.replace(/\s+/g, " ").trim();
        if (!text) return;
        if (currentStatus === "offline") {
          applyStatus("chat", true, true);
        } else if (currentStatus !== "chat") {
          applyStatus("chat", true, false);
        }
        sendWs({ type: "dm", to: activePeerId, text: text });
        chatInput.value = "";
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (currentStatus === "offline") return;
      sendWs({ type: "set_status", status: document.hidden ? "offline" : currentStatus });
    });

    if (visitorPicker) {
      visitorPicker.addEventListener("click", function (e) {
        var opt = e.target && e.target.closest ? e.target.closest(".visitor-opt") : null;
        if (!opt) return;
        e.stopPropagation();
        pinned = true;
        selectAvatar(opt.getAttribute("data-avatar-id"));
      });
    }

    if (visitorBtn) {
      visitorBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        pinned = !pinned;
        setVisitorOpen(pinned);
      });
    }

    if (visitorSelfEl) {
      visitorSelfEl.addEventListener("pointerenter", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        clearTimeout(hoverCloseTimer);
        hidePeerPop();
        if (activeTab === "chat" && visitorPop.hidden) setActiveTab(null, false);
        setVisitorOpen(true);
      });
      visitorSelfEl.addEventListener("pointerleave", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        if (pinned) return;
        clearTimeout(hoverCloseTimer);
        hoverCloseTimer = setTimeout(function () {
          if (!pinned) setVisitorOpen(false);
        }, 150);
      });
    }

    if (visitorPeersWrap) {
      visitorPeersWrap.addEventListener("pointerenter", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        clearTimeout(peerCloseTimer);
      });
      visitorPeersWrap.addEventListener("pointerleave", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        clearTimeout(peerCloseTimer);
        peerCloseTimer = setTimeout(hidePeerPop, 150);
      });
    }

    document.addEventListener("click", function (e) {
      if (!visitorWrap.contains(e.target)) {
        pinned = false;
        setVisitorOpen(false);
        hidePeerPop();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && (pinned || !visitorPop.hidden || (peerPopEl && !peerPopEl.hidden))) {
        pinned = false;
        setVisitorOpen(false);
        hidePeerPop();
        if (visitorBtn) visitorBtn.focus();
      }
    });
  }

  // ---------- page share popover ----------
  var shareWrap = $("[data-share]");
  var shareBtn = $("[data-share-btn]");
  var sharePop = $("[data-share-pop]");
  var shareThumb = $("[data-share-thumb]");
  var shareHost = $("[data-share-host]");
  var shareTitleEl = $("[data-share-title-el]");
  var shareDescEl = $("[data-share-desc-el]");
  var shareUrlEl = $("[data-share-url-el]");
  var shareCopyBtn = $("[data-share-copy]");
  var shareCopyText = $("[data-share-copy-text]");
  var shareXLink = $("[data-share-x]");
  var shareNativeBtn = $("[data-share-native]");
  var shareCopyTimer = null;
  var currentShare = null;

  function toPreviewImageSrc(imgUrl) {
    if (!imgUrl) return "/og.png";
    if (imgUrl.indexOf("https://jefferyho.com/") === 0) {
      return imgUrl.slice("https://jefferyho.com".length);
    }
    return imgUrl;
  }

  function readShareMeta(panel) {
    var p = panel || (panelsEl ? $$("[data-panel]", panelsEl).filter(function (el) { return !el.hidden; })[0] : null);
    var isEn = HOME === "/en/" || /^en\b/i.test(root.getAttribute("lang") || "");
    var canonicalEl = $('link[rel="canonical"]');
    var ogTitleEl = $('meta[property="og:title"]');
    var ogDescEl = $('meta[property="og:description"]');
    var ogImgEl = $('meta[property="og:image"]');
    var title =
      (isEn && p && p.getAttribute("data-share-title-en")) ||
      (p && p.getAttribute("data-share-title")) ||
      (ogTitleEl && ogTitleEl.getAttribute("content")) ||
      document.title;
    var description =
      (isEn && p && p.getAttribute("data-share-desc-en")) ||
      (p && p.getAttribute("data-share-desc")) ||
      (ogDescEl && ogDescEl.getAttribute("content")) ||
      "";
    var image = (p && p.getAttribute("data-share-image")) || (ogImgEl && ogImgEl.getAttribute("content")) || "https://jefferyho.com/og.png";
    var url = (p && p.getAttribute("data-share-url")) || (canonicalEl && canonicalEl.getAttribute("href")) || location.href;
    return { title: title, description: description, image: image, url: url };
  }

  function syncShareMeta(panel) {
    if (!shareWrap) return;
    currentShare = readShareMeta(panel);
    if (shareThumb) {
      shareThumb.src = toPreviewImageSrc(currentShare.image);
      shareThumb.alt = currentShare.title;
    }
    if (shareHost) shareHost.textContent = currentShare.url.replace(/^https?:\/\//, "");
    if (shareTitleEl) shareTitleEl.textContent = currentShare.title;
    if (shareDescEl) shareDescEl.textContent = currentShare.description;
    if (shareUrlEl) {
      shareUrlEl.textContent = currentShare.url;
      shareUrlEl.title = currentShare.url;
    }
    if (shareXLink) {
      shareXLink.href = "https://x.com/intent/tweet?text=" + encodeURIComponent(currentShare.title) + "&url=" + encodeURIComponent(currentShare.url);
    }
    if (shareCopyBtn && shareCopyBtn.hasAttribute("data-copied")) {
      clearTimeout(shareCopyTimer);
      shareCopyBtn.removeAttribute("data-copied");
      if (shareCopyText) shareCopyText.textContent = shareCopyBtn.getAttribute("data-label-copy") || "Copy link";
    }
  }

  function setShareOpen(open) {
    if (!sharePop || !shareBtn) return;
    if (open) syncShareMeta();
    sharePop.hidden = !open;
    shareBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function copyShareText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        ta.remove();
        if (ok) resolve();
        else reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  if (shareWrap && shareBtn && sharePop) {
    if (shareThumb) {
      shareThumb.addEventListener("error", function () {
        if (shareThumb.getAttribute("src") !== "/og.png") shareThumb.setAttribute("src", "/og.png");
      });
    }
    if (shareNativeBtn && typeof navigator.share === "function") {
      shareNativeBtn.hidden = false;
      shareNativeBtn.addEventListener("click", function () {
        var meta = currentShare || readShareMeta();
        navigator.share({ title: meta.title, text: meta.description, url: meta.url }).catch(function () {});
        setShareOpen(false);
      });
    }
    syncShareMeta();
    shareBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setShareOpen(sharePop.hidden);
    });
    if (shareCopyBtn) {
      shareCopyBtn.addEventListener("click", function () {
        var meta = currentShare || readShareMeta();
        copyShareText(meta.url).then(function () {
          shareCopyBtn.setAttribute("data-copied", "");
          if (shareCopyText) shareCopyText.textContent = shareCopyBtn.getAttribute("data-label-copied") || "Copied";
          clearTimeout(shareCopyTimer);
          shareCopyTimer = setTimeout(function () {
            shareCopyBtn.removeAttribute("data-copied");
            if (shareCopyText) shareCopyText.textContent = shareCopyBtn.getAttribute("data-label-copy") || "Copy link";
          }, 2000);
        }).catch(function () {});
      });
    }
    if (shareXLink) {
      shareXLink.addEventListener("click", function () {
        setShareOpen(false);
      });
    }
    document.addEventListener("click", function (e) {
      if (!sharePop.hidden && !shareWrap.contains(e.target)) {
        setShareOpen(false);
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !sharePop.hidden) {
        setShareOpen(false);
        shareBtn.focus();
      }
    });
  }
})();
