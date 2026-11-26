/**
 * Клиентские эффекты движения, параллакса и подсветки:
 * - Нативные CSS Scroll-Driven Animations работают без JS в поддерживающих браузерах.
 * - Fallback-логика (IntersectionObserver / scroll) запускается только там, где CSS API не поддерживается.
 * - Интерактивный курсорный блик (spotlight) на премиальных карточках.
 */

(function initMotionEffects() {
  if (typeof window === "undefined") return;

  const prefersMotion = () =>
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  const hasFinePointer = () =>
    window.matchMedia("(pointer: fine)").matches;

  // 1. Fallback для индикатора прогресса прокрутки
  function initScrollProgressFallback() {
    if (CSS.supports("animation-timeline", "scroll()") || !prefersMotion()) return;
    const progressEl = document.getElementById("app-scroll-progress");
    if (!progressEl) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressEl.style.transform = `scaleX(${ratio})`;
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true },
    );
    update();
  }

  // 2. Fallback для эффекта появления/исчезновения при скролле (ViewTimeline)
  function initScrollRevealFallback() {
    if (
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)") ||
      !prefersMotion()
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target;
          if (entry.isIntersecting) {
            el.classList.remove("is-io-pending", "is-io-exited");
            el.classList.add("is-io-visible");
          } else if (entry.boundingClientRect.top < 0) {
            el.classList.remove("is-io-visible");
            el.classList.add("is-io-exited");
          } else {
            el.classList.remove("is-io-visible", "is-io-exited");
            el.classList.add("is-io-pending");
          }
        }
      },
      {
        threshold: [0.06, 0.2],
        rootMargin: "0px 0px -30px 0px",
      },
    );

    const observeTargets = (root = document) => {
      let colIndex = 0;
      root
        .querySelectorAll(".\\+scroll-reveal, .\\+scroll-card")
        .forEach((el) => {
          if (el.dataset.ioObserved) return;
          el.dataset.ioObserved = "1";
          if (el.classList.contains("+scroll-card")) {
            el.style.setProperty("--_io-delay", `${(colIndex % 4) * 65}ms`);
            colIndex++;
          }
          const rect = el.getBoundingClientRect();
          if (rect.top > window.innerHeight * 0.92) {
            el.classList.add("is-io-pending");
          } else {
            el.classList.add("is-io-visible");
          }
          observer.observe(el);
        });
    };

    observeTargets();

    // Поддержка HTMX-подмен и Astro Server Islands
    document.addEventListener("htmx:afterSwap", (e) => {
      observeTargets(e.target || document);
    });

    const mainEl = document.querySelector("main");
    if (mainEl) {
      const mo = new MutationObserver(() => observeTargets(mainEl));
      mo.observe(mainEl, { childList: true, subtree: true });
    }
  }

  // 3. Fallback для параллакса в Hero-блоке
  function initParallaxFallback() {
    if (
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)") ||
      !prefersMotion()
    ) {
      return;
    }

    const wrapper = document.querySelector("[data-parallax-wrapper]");
    if (!wrapper) return;
    const layers = wrapper.querySelectorAll("[data-parallax-layer]");
    if (!layers.length) return;

    let active = false;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const rect = wrapper.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, scrollY / Math.max(rect.height, 600)));

      layers.forEach((layer) => {
        const depth = Number(layer.getAttribute("data-parallax-depth") || "60");
        layer.style.transform = `translate3d(0, ${Math.round(progress * depth)}px, 0)`;
      });
    };

    const onScroll = () => {
      if (!active || rafId) return;
      rafId = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          active = entry.isIntersecting;
          if (active) {
            window.addEventListener("scroll", onScroll, { passive: true });
            update();
          } else {
            window.removeEventListener("scroll", onScroll);
          }
        }
      },
      { threshold: 0 },
    );
    io.observe(wrapper);
  }

  // 4. Fallback для изменения шапки при скролле
  function initHeaderScrollFallback() {
    if (
      CSS.supports("(animation-timeline: scroll()) and (animation-range: 0% 100%)")
    ) {
      return;
    }
    const header = document.querySelector('[data-cmp="AppHeader"]');
    if (!header) return;

    const update = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  // 5. Курсорный прожектор (Spotlight) на премиальных поверхностях
  function initPointerSpotlight() {
    if (!hasFinePointer() || !prefersMotion()) return;

    let rafId = 0;
    let lastEvent = null;

    const apply = () => {
      rafId = 0;
      if (!lastEvent) return;
      const target = lastEvent.target?.closest?.(".\\+spotlight-surface");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const x = ((lastEvent.clientX - rect.left) / rect.width) * 100;
      const y = ((lastEvent.clientY - rect.top) / rect.height) * 100;
      target.style.setProperty("--_mx", `${x.toFixed(1)}%`);
      target.style.setProperty("--_my", `${y.toFixed(1)}%`);
    };

    document.addEventListener(
      "pointermove",
      (e) => {
        lastEvent = e;
        if (!rafId) rafId = requestAnimationFrame(apply);
      },
      { passive: true },
    );
  }

  // 6. Интерактивные стрелки и индикаторы для секционных каруселей StoreSection
  function initStoreCarousels() {
    document.addEventListener("click", (e) => {
      const arrow = e.target.closest("[data-carousel-dir]");
      const indicator = e.target.closest("[data-carousel-indicator]");
      if (!arrow && !indicator) return;

      const section = (arrow || indicator).closest('[data-cmp="StoreSection"]');
      if (!section) return;

      const track = section.querySelector("[data-carousel-track]");
      const dots = Array.from(section.querySelectorAll("[data-carousel-indicator]"));
      if (!track || !dots.length) return;

      let activeIdx = dots.findIndex((d) => d.classList.contains("is-active"));
      if (activeIdx < 0) activeIdx = 0;

      if (arrow) {
        const dir = Number(arrow.getAttribute("data-carousel-dir") || "1");
        activeIdx = (activeIdx + dir + dots.length) % dots.length;
      } else if (indicator) {
        activeIdx = Number(indicator.getAttribute("data-carousel-indicator") || "0");
      }

      dots.forEach((d, idx) => {
        d.classList.toggle("is-active", idx === activeIdx);
        d.setAttribute("aria-current", idx === activeIdx ? "true" : "false");
      });

      // Если внутри есть горизонтальный скролл-трек — плавно прокручиваем к нужной странице
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll > 8) {
        const targetX =
          dots.length > 1
            ? Math.round((maxScroll / (dots.length - 1)) * activeIdx)
            : 0;
        track.scrollTo({
          left: targetX,
          behavior: prefersMotion() ? "smooth" : "auto",
        });
      } else if (prefersMotion()) {
        // Иначе даем мягкий тактильный визуальный импульс смены подборки
        track.classList.remove("is-switching");
        void track.offsetWidth;
        track.classList.add("is-switching");
      }
    });

    // Синхронизация активного индикатора при ручной горизонтальной прокрутке
    const bindTracks = (root = document) => {
      root.querySelectorAll("[data-carousel-track].is-scrollable").forEach((track) => {
        if (track.dataset.syncBound) return;
        track.dataset.syncBound = "1";
        let rafId = 0;
        track.addEventListener(
          "scroll",
          () => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              const section = track.closest('[data-cmp="StoreSection"]');
              if (!section) return;
              const dots = Array.from(
                section.querySelectorAll("[data-carousel-indicator]"),
              );
              const maxScroll = track.scrollWidth - track.clientWidth;
              if (!dots.length || maxScroll <= 8) return;
              const idx = Math.round(
                (track.scrollLeft / maxScroll) * (dots.length - 1),
              );
              dots.forEach((d, i) => {
                d.classList.toggle("is-active", i === idx);
                d.setAttribute("aria-current", i === idx ? "true" : "false");
              });
            });
          },
          { passive: true },
        );
      });
    };

    bindTracks();
    const mainEl = document.querySelector("main");
    if (mainEl) {
      new MutationObserver(() => bindTracks(mainEl)).observe(mainEl, {
        childList: true,
        subtree: true,
      });
    }
  }

  // 7. Поповер-тултипы карточек игр с нативным CSS Anchor Positioning (+ inline fallback)
  function initProductCardTooltips() {
    if (!hasFinePointer()) return;

    const supportsNativeAnchor = CSS.supports("position-area", "inline-end");
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
    let activeTooltip = null;
    let activeCard = null;
    let hideTimer = null;

    const positionFallback = (card, tooltip) => {
      if (supportsNativeAnchor) return;
      const rect = card.getBoundingClientRect();
      const width = 324;
      const gap = 14;
      const fitsRight = rect.right + gap + width <= window.innerWidth - 12;
      const left = fitsRight
        ? rect.right + gap
        : Math.max(12, rect.left - gap - width);
      const top = Math.max(
        12,
        Math.min(rect.top, window.innerHeight - 360),
      );
      tooltip.style.inset = "auto";
      tooltip.style.margin = "0";
      tooltip.style.left = `${Math.round(left)}px`;
      tooltip.style.top = `${Math.round(top)}px`;
      tooltip.dataset.fallbackSide = fitsRight ? "right" : "left";
    };

    const closeActive = () => {
      if (!activeTooltip) return;
      try {
        if (supportsPopover && activeTooltip.matches(":popover-open")) {
          activeTooltip.hidePopover();
        } else {
          activeTooltip.classList.remove("is-open");
        }
      } catch {
        activeTooltip.classList.remove("is-open");
      }
      activeTooltip = null;
      activeCard = null;
    };

    const openForCard = (card) => {
      if (window.innerWidth < 1024) return;
      const tooltipId = card.getAttribute("data-tooltip-id");
      if (!tooltipId) return;
      const tooltip = document.getElementById(tooltipId);
      if (!tooltip) return;

      clearTimeout(hideTimer);
      if (activeTooltip && activeTooltip !== tooltip) {
        closeActive();
      }

      positionFallback(card, tooltip);
      try {
        if (supportsPopover && !tooltip.matches(":popover-open")) {
          tooltip.showPopover();
        } else {
          tooltip.classList.add("is-open");
        }
      } catch {
        tooltip.classList.add("is-open");
      }
      activeTooltip = tooltip;
      activeCard = card;
    };

    document.addEventListener("pointerover", (e) => {
      const card = e.target?.closest?.('[data-cmp="ProductCard"]');
      if (card && card !== activeCard) {
        openForCard(card);
      }
    });

    document.addEventListener("pointerout", (e) => {
      if (!activeCard) return;
      const next = e.relatedTarget?.closest?.('[data-cmp="ProductCard"]');
      if (next === activeCard) return;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(closeActive, 90);
    });

    document.addEventListener("focusin", (e) => {
      const card = e.target?.closest?.('[data-cmp="ProductCard"]');
      if (card) openForCard(card);
    });

    document.addEventListener("focusout", (e) => {
      if (!activeCard) return;
      const next = e.relatedTarget?.closest?.('[data-cmp="ProductCard"]');
      if (next !== activeCard) closeActive();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeActive();
    });

    window.addEventListener("scroll", closeActive, { passive: true });
  }

  // 8. Кнопка возврата наверх (+ fallback видимости без CSS scroll())
  function initScrollToTop() {
    const btn = document.getElementById("app-scroll-to-top");
    if (!btn) return;

    btn.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: prefersMotion() ? "smooth" : "auto",
      });
    });

    const supportsNative =
      CSS.supports("(animation-timeline: scroll()) and (animation-range: 0% 100%)") &&
      prefersMotion();

    if (!supportsNative) {
      const update = () => {
        btn.classList.toggle("is-visible", window.scrollY > 300);
      };
      window.addEventListener("scroll", update, { passive: true });
      update();
    }
  }

  // 9. WAAPI fallback для горизонтальной глубины слайдов в каруселях
  function initInlineCarouselFallback() {
    if (
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)") ||
      !prefersMotion()
    ) {
      return;
    }

    document.querySelectorAll("[data-carousel-track].is-scrollable").forEach((scroller) => {
      const items = scroller.querySelectorAll(".\\+scroll-inline-item");
      if (!items.length) return;

      const anims = new Map();
      items.forEach((item) => {
        const anim = item.animate(
          { scale: ["0.92", "1", "0.92"], opacity: [0.55, 1, 0.55] },
          { duration: 1, fill: "both" },
        );
        anim.pause();
        anims.set(item, anim);
      });

      const tick = () => {
        const rect = scroller.getBoundingClientRect();
        items.forEach((item) => {
          const anim = anims.get(item);
          if (!anim) return;
          const r = item.getBoundingClientRect();
          const progress = Math.min(
            1,
            Math.max(0, (r.left + r.width / 2 - rect.left) / Math.max(rect.width, 1)),
          );
          anim.currentTime = progress;
        });
      };

      scroller.addEventListener("scroll", tick, { passive: true });
      tick();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initScrollProgressFallback();
    initScrollRevealFallback();
    initParallaxFallback();
    initHeaderScrollFallback();
    initPointerSpotlight();
    initStoreCarousels();
    initProductCardTooltips();
    initScrollToTop();
    initInlineCarouselFallback();
  });
})();
