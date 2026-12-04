(() => {
  const header = document.querySelector(".site-header");
  const inner = header?.querySelector(".header-inner");
  const menu = document.getElementById("site-menu");

  if (!header || !inner || !menu) {
    return;
  }

  let lastHeaderWidth = 0;
  let rafId = 0;

  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js")
      .then(() => {
        lastHeaderWidth = 0;
        updateNavigationLayout();
      })
      .catch(() => {});
  }

  function isMenuOpen() {
    try {
      return menu.matches(":popover-open");
    } catch {
      return menu.classList.contains(":popover-open");
    }
  }

  function updateNavigationLayout(forceMeasure = false) {
    const headerWidth = header.getBoundingClientRect().width;
    const currentlyWide = header.classList.contains("is-wide");

    if (!forceMeasure && !currentlyWide && headerWidth <= lastHeaderWidth && lastHeaderWidth > 0) {
      return;
    }

    lastHeaderWidth = headerWidth;
    const wasOpen = !currentlyWide && isMenuOpen();

    if (wasOpen && typeof menu.hidePopover === "function") {
      menu.hidePopover();
    }

    header.classList.add("is-measuring", "is-wide");
    menu.removeAttribute("popover");

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (fitsInline) {
      header.classList.add("is-wide");
      menu.removeAttribute("popover");
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      if (wasOpen && typeof menu.showPopover === "function") {
        menu.showPopover();
      }
    }

    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  }

  // Close the collapsed popover after selecting a same-page hash link.
  menu.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a") : null;
    if (!link || header.classList.contains("is-wide")) {
      return;
    }
    const isSamePageHash =
      link.hash &&
      link.pathname === window.location.pathname &&
      link.origin === window.location.origin;

    if (isSamePageHash && isMenuOpen() && typeof menu.hidePopover === "function") {
      menu.hidePopover();
    }
  });

  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => {
      updateNavigationLayout();
    });
    observer.observe(header);
    observer.observe(menu);
  } else {
    window.addEventListener("resize", () => updateNavigationLayout(true), { passive: true });
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      updateNavigationLayout(true);
    });
  }

  updateNavigationLayout(true);
})();
