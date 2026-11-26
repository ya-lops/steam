/**
 * Клиентский менеджер состояния магазина Steam (Корзина, Список желаемого, Уведомления)
 * Подключение современных инструментов фронтенда: Alpine.js и HTMX
 */
import htmx from "htmx.org";
import Alpine from "alpinejs";

if (typeof window !== "undefined") {
  window.htmx = htmx;
  window.Alpine = Alpine;
  Alpine.start();
}

(function initSteamStore() {
  if (typeof window === "undefined") return;

  const CART_KEY = "steam_re_cart";
  const WISHLIST_KEY = "steam_re_wishlist";

  // Стартовые данные для первой загрузки
  const DEFAULT_CART = [1091500, 1245620];
  const DEFAULT_WISHLIST = [553850, 1174180, 2050650];

  // Runtime-проверка поддержки дискретного перехода display (обход бага Firefox 1882408)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (
      !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
      !document.body
    ) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText =
      "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  async function removeAnimatedElement(el) {
    if (canTransitionDisplay()) {
      el.hidden = true;
    } else {
      el.setAttribute("data-closing", "");
    }

    const animations =
      typeof el.getAnimations === "function" ? el.getAnimations() : [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }
    el.remove();
  }

  function getStored(key, fallback) {
    try {
      const item = localStorage.getItem(key);
      if (item === null) {
        localStorage.setItem(key, JSON.stringify(fallback));
        return fallback;
      }
      return JSON.parse(item) || fallback;
    } catch {
      return fallback;
    }
  }

  function setStored(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn("Ошибка записи в localStorage", e);
    }
  }

  const SteamStore = {
    // Получение списка ID товаров в корзине
    getCart() {
      return getStored(CART_KEY, DEFAULT_CART);
    },

    isInCart(id) {
      return this.getCart().includes(Number(id));
    },

    // Добавление игры в корзину
    addToCart(id, name) {
      const numId = Number(id);
      const cart = this.getCart();
      if (!cart.includes(numId)) {
        cart.push(numId);
        setStored(CART_KEY, cart);
        this.updateBadges();
        window.dispatchEvent(
          new CustomEvent("steam:cart-changed", {
            detail: { cart, id: numId },
          }),
        );
        this.showToast(
          name ? `«${name}» добавлена в корзину!` : "Товар добавлен в корзину!",
          "success",
        );
      } else {
        this.showToast("Этот товар уже есть в вашей корзине", "info");
      }
    },

    // Удаление игры из корзины
    removeFromCart(id) {
      const numId = Number(id);
      const cart = this.getCart().filter((item) => item !== numId);
      setStored(CART_KEY, cart);
      this.updateBadges();
      window.dispatchEvent(
        new CustomEvent("steam:cart-changed", { detail: { cart, id: numId } }),
      );
      this.showToast("Товар удален из корзины", "info");
    },

    // Полная очистка корзины
    clearCart() {
      setStored(CART_KEY, []);
      this.updateBadges();
      window.dispatchEvent(
        new CustomEvent("steam:cart-changed", { detail: { cart: [] } }),
      );
      this.showToast("Корзина очищена", "info");
    },

    // Получение списка желаемого
    getWishlist() {
      return getStored(WISHLIST_KEY, DEFAULT_WISHLIST);
    },

    isInWishlist(id) {
      return this.getWishlist().includes(Number(id));
    },

    // Переключение товара в списке желаемого
    toggleWishlist(id, name) {
      const numId = Number(id);
      let list = this.getWishlist();
      const exists = list.includes(numId);
      if (exists) {
        list = list.filter((item) => item !== numId);
        setStored(WISHLIST_KEY, list);
        this.showToast(
          name
            ? `«${name}» удалена из желаемого`
            : "Удалено из списка желаемого",
          "info",
        );
      } else {
        list.push(numId);
        setStored(WISHLIST_KEY, list);
        this.showToast(
          name
            ? `«${name}» добавлена в список желаемого!`
            : "Добавлено в список желаемого!",
          "success",
        );
      }
      this.updateBadges();
      window.dispatchEvent(
        new CustomEvent("steam:wishlist-changed", {
          detail: { wishlist: list, id: numId, added: !exists },
        }),
      );
      return !exists;
    },

    // Обновление счетчиков в шапке с микро-анимацией пульсации
    updateBadges() {
      const cart = this.getCart();
      const wishlist = this.getWishlist();

      document.querySelectorAll("[data-cart-counter]").forEach((el) => {
        const prev = el.textContent;
        const current = cart.length.toString();
        el.textContent = current;
        el.classList.toggle("hidden", cart.length === 0);
        if (prev !== current && cart.length > 0) {
          el.classList.remove("badge-pulse");
          void el.offsetWidth;
          el.classList.add("badge-pulse");
        }
      });

      document.querySelectorAll("[data-wishlist-counter]").forEach((el) => {
        const prev = el.textContent;
        const current = wishlist.length.toString();
        el.textContent = current;
        el.classList.toggle("hidden", wishlist.length === 0);
        if (prev !== current && wishlist.length > 0) {
          el.classList.remove("badge-pulse");
          void el.offsetWidth;
          el.classList.add("badge-pulse");
        }
      });
    },

    // Всплывающие уведомления с плавным вылетом и физическим исчезновением
    showToast(message, type = "success") {
      let container = document.getElementById("steam-toast-container");
      if (!container) {
        container = document.createElement("div");
        container.id = "steam-toast-container";
        container.className = "steam-toast-container";
        document.body.appendChild(container);
      }

      const toast = document.createElement("div");
      toast.className = `steam-toast steam-toast-${type}`;
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");

      const iconText = type === "success" ? "✓" : "ℹ";

      toast.innerHTML = `
        <div class="toast-header">
          <div class="toast-icon font-bold">${iconText}</div>
          <div class="toast-content">
            <div class="toast-title">Steam :RE</div>
            <div class="toast-message">${message}</div>
          </div>
          <button type="button" class="toast-close" aria-label="Закрыть уведомление">✕</button>
        </div>
        <div class="toast-bar"></div>
      `;

      container.appendChild(toast);

      const closeBtn = toast.querySelector(".toast-close");
      let dismissed = false;
      const remove = () => {
        if (dismissed) return;
        dismissed = true;
        removeAnimatedElement(toast);
      };

      closeBtn.addEventListener("click", remove);
      setTimeout(remove, 3600);
    },
  };

  window.SteamStore = SteamStore;

  // Глобальный делегат кликов по кнопкам с атрибутом data-steam-action
  document.addEventListener("DOMContentLoaded", () => {
    function syncWishlistButtons() {
      const list = SteamStore.getWishlist();
      document
        .querySelectorAll('[data-steam-action="toggle-wishlist"]')
        .forEach((btn) => {
          const id = Number(btn.getAttribute("data-game-id"));
          btn.classList.toggle("is-wishlisted", list.includes(id));
        });
    }

    SteamStore.updateBadges();
    syncWishlistButtons();

    window.addEventListener("steam:wishlist-changed", syncWishlistButtons);
    document.addEventListener("htmx:afterSwap", () => {
      SteamStore.updateBadges();
      syncWishlistButtons();
    });

    // Синхронизация иконок «лайк / в желаемое» после подгрузки Astro Server Islands
    const mainEl = document.querySelector("main");
    if (mainEl) {
      const mo = new MutationObserver(syncWishlistButtons);
      mo.observe(mainEl, { childList: true, subtree: true });
    }

    document.addEventListener("click", (e) => {
      const target = e.target.closest("[data-steam-action]");
      if (!target) return;

      const action = target.getAttribute("data-steam-action");
      const id = target.getAttribute("data-game-id");
      const name = target.getAttribute("data-game-name") || "";

      if (action === "add-to-cart") {
        e.preventDefault();
        e.stopPropagation();
        SteamStore.addToCart(id, name);
      } else if (action === "toggle-wishlist") {
        e.preventDefault();
        e.stopPropagation();
        const added = SteamStore.toggleWishlist(id, name);
        target.classList.toggle("is-wishlisted", added);
        syncWishlistButtons();
      }
    });
  });
})();
