(function () {
  var root = document.documentElement;
  var ORDER = ["system", "light", "dark"];

  function read() {
    try {
      var t = localStorage.getItem("theme");
      return t === "light" || t === "dark" ? t : "system";
    } catch (e) {
      return "system";
    }
  }

  function apply(choice) {
    if (choice === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", choice);
    root.setAttribute("data-theme-choice", choice);
    var btn = document.querySelector("[data-theme-toggle]");
    if (btn) {
      var label = btn.getAttribute("data-label-" + choice) || choice;
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    }
  }

  var current = read();
  apply(current);

  var toggle = document.querySelector("[data-theme-toggle]");
  if (toggle) {
    toggle.addEventListener("click", function () {
      current = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
      try {
        if (current === "system") localStorage.removeItem("theme");
        else localStorage.setItem("theme", current);
      } catch (e) {}
      apply(current);
    });
  }

  // Header: hairline once the page scrolls; menu sheet on narrow screens.
  var top = document.querySelector("[data-top]");
  var menu = document.querySelector("[data-menu]");
  if (top) {
    var onScroll = function () {
      top.classList.toggle("scrolled", window.scrollY > 4);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  function setMenu(open) {
    if (!top || !menu) return;
    top.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menu) {
    menu.addEventListener("click", function () {
      setMenu(!top.classList.contains("open"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
    document.addEventListener("click", function (e) {
      if (!top.contains(e.target) || e.target.closest(".nav a")) setMenu(false);
    });
  }

  // Scroll spy: mark the section (homepage nav) or heading (table of contents) nearest the top.
  function spy(targets, links, attr) {
    if (!targets.length || !("IntersectionObserver" in window)) return;
    var visible = {};
    var mark = function (id) {
      links.forEach(function (a) {
        if (a.getAttribute("href").split("#")[1] === id) a.setAttribute("aria-current", attr);
        else a.removeAttribute("aria-current");
      });
    };
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          visible[e.target.id] = e.isIntersecting;
        });
        for (var i = 0; i < targets.length; i++) {
          if (visible[targets[i].id]) return mark(targets[i].id);
        }
      },
      { rootMargin: "-64px 0px -60% 0px" }
    );
    targets.forEach(function (t) {
      io.observe(t);
    });
  }
  var sections = document.querySelectorAll("[data-section]");
  if (sections.length) {
    spy(Array.prototype.slice.call(sections), document.querySelectorAll("[data-nav]"), "true");
    // Above the first section nothing is current.
    window.addEventListener(
      "scroll",
      function () {
        if (sections[0].getBoundingClientRect().top > window.innerHeight * 0.4) {
          document.querySelectorAll("[data-nav]").forEach(function (a) {
            a.removeAttribute("aria-current");
          });
        }
      },
      { passive: true }
    );
  }
  var tocLinks = document.querySelectorAll("[data-toc]");
  if (tocLinks.length) {
    var heads = [];
    tocLinks.forEach(function (a) {
      var h = document.getElementById(a.getAttribute("href").slice(1));
      if (h) heads.push(h);
    });
    spy(heads, tocLinks, "true");
  }

  // Hover / touch prefetch of in-site pages for browsers without Speculation Rules (Safari, Firefox).
  var supportsRules = HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules");
  if (!supportsRules) {
    var fetched = {};
    var prefetch = function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.origin !== location.origin || a.pathname.indexOf("/v2/") !== 0) return;
      var href = a.origin + a.pathname;
      if (fetched[href] || href === location.origin + location.pathname) return;
      fetched[href] = true;
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.href = href;
      document.head.appendChild(link);
    };
    document.addEventListener("mouseover", prefetch, { passive: true });
    document.addEventListener("touchstart", prefetch, { passive: true });
  }
})();
