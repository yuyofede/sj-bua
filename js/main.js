/* Sjøbua Lillesand — navigation, opening status, reveal and booking */
(() => {
  "use strict";

  const header = document.getElementById("site-header");
  const navToggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  const body = document.body;

  /* ---------------------------------------------------------------------
     Hero title — linjene faller på plass
     --------------------------------------------------------------------- */
  const heroTitle = document.getElementById("hero-title");
  if (heroTitle) {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let settleTimer;

    const settle = () => {
      window.clearTimeout(settleTimer);
      requestAnimationFrame(() => heroTitle.classList.add("is-settled"));
    };

    if (motionQuery.matches) {
      heroTitle.classList.add("is-settled");
    } else {
      // Vent kort på at fontene er klare, men aldri på bekostning av visningen
      const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      settleTimer = window.setTimeout(settle, 900);
      fontsReady.then(settle, settle);
    }

    motionQuery.addEventListener("change", (event) => {
      if (event.matches) settle();
    });
  }

  /* ---------------------------------------------------------------------
     Header state
     --------------------------------------------------------------------- */
  let lastScroll = -1;

  const updateHeader = () => {
    const y = window.scrollY;
    if (y === lastScroll) return;
    lastScroll = y;
    header.classList.toggle("is-scrolled", y > 24);
  };

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  /* ---------------------------------------------------------------------
     Mobile navigation
     --------------------------------------------------------------------- */
  if (navToggle && nav) {
    const setMenu = (open) => {
      body.classList.toggle("nav-open", open);
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Lukk meny" : "Åpne meny");
      if (open) {
        const firstLink = nav.querySelector("a");
        if (firstLink) firstLink.focus({ preventScroll: true });
      } else if (document.activeElement && nav.contains(document.activeElement)) {
        navToggle.focus({ preventScroll: true });
      }
    };

    navToggle.addEventListener("click", () => {
      setMenu(!body.classList.contains("nav-open"));
    });

    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (link && body.classList.contains("nav-open")) setMenu(false);
    });

    document.addEventListener("keydown", (event) => {
      if (!body.classList.contains("nav-open")) return;

      if (event.key === "Escape") {
        setMenu(false);
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = [navToggle, ...nav.querySelectorAll("a")];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 900 && body.classList.contains("nav-open")) {
        setMenu(false);
      }
    });
  }

  /* ---------------------------------------------------------------------
     Scroll spy
     --------------------------------------------------------------------- */
  const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')];
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => {
            const active = link.getAttribute("href") === `#${entry.target.id}`;
            link.classList.toggle("is-active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-42% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach((section) => spy.observe(section));
  }

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */
  const revealItems = [...document.querySelectorAll("[data-reveal]")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (revealItems.length) {
    if (reducedMotion || !("IntersectionObserver" in window)) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
    } else {
      const revealer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            revealer.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
      );

      revealItems.forEach((item) => revealer.observe(item));
    }
  }

  /* ---------------------------------------------------------------------
     Opening hours (Europe/Oslo)
     --------------------------------------------------------------------- */
  const schedule = {
    // 0 = Sunday. Minutes from midnight. Close may pass midnight.
    0: { open: 11 * 60, close: 23 * 60 }, // Sunday
    1: { open: 10 * 60, close: 23 * 60 }, // Monday
    2: { open: 10 * 60, close: 23 * 60 }, // Tuesday
    3: { open: 10 * 60, close: 23 * 60 }, // Wednesday
    4: { open: 10 * 60, close: 24 * 60 }, // Thursday
    5: { open: 10 * 60, close: 26.5 * 60 }, // Friday
    6: { open: 10 * 60, close: 26.5 * 60 }, // Saturday
  };

  const dayNames = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const dayIndex = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  const formatTime = (minutes) => {
    let m = minutes;
    if (m >= 24 * 60) m -= 24 * 60;
    const h = Math.floor(m / 60);
    const mm = Math.round(m % 60);
    return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const osloNow = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Oslo",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());

    const get = (type) => parts.find((part) => part.type === type)?.value || "";
    const weekday = get("weekday");
    let hour = parseInt(get("hour"), 10);
    if (hour === 24) hour = 0;
    const minute = parseInt(get("minute"), 10);

    return {
      day: dayIndex[weekday] ?? new Date().getDay(),
      minutes: hour * 60 + minute,
    };
  };

  const openState = () => {
    const now = osloNow();
    const today = schedule[now.day];
    const yesterday = schedule[(now.day + 6) % 7];

    if (now.minutes >= today.open && now.minutes < today.close) {
      return { open: true, close: today.close };
    }

    if (now.minutes + 24 * 60 >= yesterday.open && now.minutes + 24 * 60 < yesterday.close) {
      return { open: true, close: yesterday.close - 24 * 60 };
    }

    if (now.minutes < today.open) {
      return { open: false, nextDay: now.day, nextOpen: today.open, tomorrow: false };
    }

    for (let offset = 1; offset <= 7; offset += 1) {
      const day = (now.day + offset) % 7;
      if (schedule[day]) {
        return {
          open: false,
          nextDay: day,
          nextOpen: schedule[day].open,
          tomorrow: offset === 1,
        };
      }
    }

    return { open: false };
  };

  const updateOpenStatus = () => {
    const state = openState();
    let text;

    if (state.open) {
      const closing = formatTime(state.close);
      text = `Åpent nå · stenger ${closing}`;
    } else if (state.nextOpen !== undefined) {
      const when = state.tomorrow ? "i morgen" : dayNames[state.nextDay];
      text = `Stengt · åpner ${when} ${formatTime(state.nextOpen)}`;
    } else {
      text = "Stengt";
    }

    document.querySelectorAll("[data-open-status]").forEach((status) => {
      const textNode = status.querySelector("[data-open-text]");
      if (textNode) textNode.textContent = text;
      status.classList.toggle("is-closed", !state.open);
    });
  };

  updateOpenStatus();
  window.setInterval(updateOpenStatus, 60 * 1000);

  /* ---------------------------------------------------------------------
     Booking request (mailto)
     --------------------------------------------------------------------- */
  const bookingForm = document.getElementById("booking-form");
  const formStatus = document.getElementById("form-status");

  if (bookingForm) {
    const dateInput = bookingForm.querySelector("#date");
    if (dateInput) {
      const now = new Date();
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
      dateInput.min = local.toISOString().slice(0, 10);
    }

    const setStatus = (message) => {
      if (formStatus) formStatus.textContent = message;
    };

    const markInvalid = (field, invalid) => {
      field.classList.toggle("is-invalid", invalid);
      if (invalid) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    };

    bookingForm.querySelectorAll("input, select, textarea").forEach((field) => {
      field.addEventListener("input", () => markInvalid(field, false));
      field.addEventListener("change", () => markInvalid(field, false));
    });

    bookingForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const required = [...bookingForm.querySelectorAll("[required]")];
      let firstInvalid = null;

      required.forEach((field) => {
        const empty = !field.value.trim();
        const invalidEmail =
          field.type === "email" && field.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value);
        const invalid = empty || invalidEmail;
        markInvalid(field, Boolean(invalid));
        if (invalid && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        setStatus("Fyll ut de merkede feltene, så sender vi forespørselen.");
        firstInvalid.focus();
        return;
      }

      const data = new FormData(bookingForm);
      const get = (key) => String(data.get(key) || "").trim();
      const date = get("date").split("-").reverse().join(".");
      const name = get("name");
      const phone = get("phone");
      const email = get("email");
      const time = get("time");
      const guests = get("guests");
      const occasion = get("occasion");
      const message = get("message");

      const subject = `Bordbestilling – ${name} – ${date} kl. ${time}`;
      const lines = [
        `Navn: ${name}`,
        `Telefon: ${phone}`,
        `E-post: ${email}`,
        `Dato: ${date}`,
        `Tid: ${time}`,
        `Antall personer: ${guests}`,
        `Anledning: ${occasion}`,
        "",
        message ? `Melding: ${message}` : "Melding: –",
        "",
        "Sendt fra sjobualillesand.no",
      ];

      const mailto = `mailto:sjobua.lillesand@gmail.com?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(lines.join("\n"))}`;

      setStatus("E-postprogrammet ditt åpnes. Du kan også ringe 405 65 550.");
      window.location.href = mailto;
    });
  }

  /* ---------------------------------------------------------------------
     Interactive menu
     --------------------------------------------------------------------- */
  const menu = document.querySelector(".menu");

  if (menu) {
    const tabs = [...menu.querySelectorAll('[role="tab"]')];
    const panels = [...menu.querySelectorAll('[role="tabpanel"]')];
    const allergenSelect = document.getElementById("allergen-filter");
    const filterReset = document.getElementById("filter-reset");
    const filterStatus = document.getElementById("menu-filter-status");

    const activateTab = (tab, focus = false) => {
      tabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
        item.classList.toggle("is-active", selected);
      });

      panels.forEach((panel) => {
        const selected = panel.id === tab.getAttribute("aria-controls");
        panel.hidden = !selected;
        panel.classList.toggle("is-active", selected);
      });

      if (focus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => activateTab(tab));

      tab.addEventListener("keydown", (event) => {
        let next = null;

        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;

        if (next !== null) {
          event.preventDefault();
          activateTab(tabs[next], true);
        }
      });
    });

    const applyFilter = () => {
      const value = allergenSelect ? allergenSelect.value : "";
      const cards = [...menu.querySelectorAll(".dish-card")];
      let visible = 0;

      cards.forEach((card) => {
        const allergens = (card.dataset.allergens || "").split(/\s+/).filter(Boolean);
        const hide = Boolean(value) && allergens.includes(value);
        card.hidden = hide;
        if (!hide) visible += 1;
      });

      panels.forEach((panel) => {
        const hasVisible = [...panel.querySelectorAll(".dish-card")].some((card) => !card.hidden);
        const empty = panel.querySelector(".menu-empty");
        if (empty) empty.hidden = hasVisible;
      });

      if (filterStatus && allergenSelect) {
        if (value) {
          const label = allergenSelect.options[allergenSelect.selectedIndex].textContent
            .replace(/^\d+\.\s*/, "")
            .toLowerCase();
          filterStatus.textContent = visible
            ? `${visible} av ${cards.length} retter er uten ${label}.`
            : `Ingen av rettene er uten ${label}.`;
        } else {
          filterStatus.textContent = "";
        }
      }

      if (filterReset) filterReset.hidden = !value;
    };

    if (allergenSelect) allergenSelect.addEventListener("change", applyFilter);

    const clearFilter = () => {
      if (!allergenSelect) return;
      allergenSelect.value = "";
      applyFilter();
      allergenSelect.focus({ preventScroll: true });
    };

    if (filterReset) filterReset.addEventListener("click", clearFilter);
    menu.querySelectorAll(".menu-empty-reset").forEach((button) => {
      button.addEventListener("click", clearFilter);
    });

    applyFilter();
  }

  /* ---------------------------------------------------------------------
     Gallery lightbox
     --------------------------------------------------------------------- */
  const galleryItems = [...document.querySelectorAll(".gallery-item, .menu-photo, .dish-photo")];
  const lightbox = document.getElementById("lightbox");

  if (galleryItems.length && lightbox) {
    const lightboxImage = lightbox.querySelector("img");
    const lightboxCaption = lightbox.querySelector(".lightbox-caption");
    const closeButton = lightbox.querySelector(".lightbox-close");
    let current = 0;

    const show = (index) => {
      current = (index + galleryItems.length) % galleryItems.length;
      const item = galleryItems[current];
      const image = item.querySelector("img");
      lightboxImage.src = item.dataset.full || image.src;
      lightboxImage.alt = image.alt;
      if (lightboxCaption) lightboxCaption.textContent = item.dataset.caption || "";
    };

    galleryItems.forEach((item, index) => {
      item.addEventListener("click", () => {
        show(index);
        body.classList.add("lightbox-open");
        lightbox.showModal();
      });
    });

    const close = () => {
      lightbox.close();
      body.classList.remove("lightbox-open");
    };

    if (closeButton) closeButton.addEventListener("click", close);

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) close();
    });

    lightbox.addEventListener("close", () => body.classList.remove("lightbox-open"));

    lightbox.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        show(current + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        show(current - 1);
      }
    });
  }

  /* ---------------------------------------------------------------------
     Footer year
     --------------------------------------------------------------------- */
  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
})();
