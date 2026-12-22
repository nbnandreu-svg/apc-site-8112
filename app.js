(() => {
  "use strict";

  // Keep the local review link to the former home banner working.
  if (location.hash === "#cybersecurity" && document.getElementById("heroSection")) {
    location.replace("about.html#cybersecurity");
    return;
  }

  const progressBar = document.getElementById("scrollProgressBar");
  const manifestoSection = document.getElementById("manifesto");
  const manifestoStage = document.getElementById("manifestoStage");
  const manifestoCore = manifestoStage?.querySelector(".core-text") || manifestoStage;
  const routesSection = document.getElementById("routes");
  const routesSurface = document.getElementById("routesSurface");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rafPending = false;

  function updateScrollEffects() {
    rafPending = false;
    const scrollY = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar && maxScroll > 0) {
      progressBar.style.width = `${Math.min(100, (scrollY / maxScroll) * 100)}%`;
    }

    if (manifestoSection && manifestoStage && !reducedMotion && !manifestoSection.classList.contains("wide-entry")) {
      const vh = window.innerHeight;
      const clamp = value => Math.max(0, Math.min(1, value));
      const desktop = window.innerWidth > 900;
      const top = manifestoSection.getBoundingClientRect().top;
      // Preserve the original 48vh approach. Light crosses the copy only after both rows settle.
      const distance = Math.max(1, manifestoSection.offsetHeight - vh);
      const approach = Math.min(distance, vh * .48);
      const row = desktop ? clamp(-top / approach) : 1;
      const light = desktop
        ? clamp((-top - approach) / Math.max(1, distance - approach - vh * .06))
        : clamp((vh * .85 - manifestoCore.getBoundingClientRect().top) / (vh * .41));
      manifestoStage.style.setProperty("--p", row.toFixed(4));
      manifestoStage.style.setProperty("--accent", (90 - 80 * light).toFixed(2) + "%");
      manifestoStage.style.setProperty("--resolved", light.toFixed(4));
    }

    // Zngr-style white portal expansion for Screen 4 (#routes)
    if (routesSection && routesSurface && window.innerWidth > 900) {
      const r = routesSection.getBoundingClientRect();
      const vh = window.innerHeight;
      const expand = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.62)));
      routesSurface.style.setProperty("--expand", expand.toFixed(4));
    }

    // Subtle depth scroll-parallax inside case cards
    if (!reducedMotion && window.innerWidth > 900) {
      const vh = window.innerHeight;
      document.querySelectorAll(".case-card").forEach((card) => {
        const cr = card.getBoundingClientRect();
        if (cr.bottom > -80 && cr.top < vh + 80) {
          const norm = (cr.top + cr.height * 0.5 - vh * 0.5) / vh;
          const py = Math.max(-26, Math.min(26, norm * -34));
          card.style.setProperty("--py", `${py.toFixed(1)}px`);
        }
      });
    }
  }

  // Cursor spotlight glow on Route cards & Case cards
  if (!reducedMotion) {
    document.querySelectorAll(".route-card, .case-card").forEach((el) => {
      el.addEventListener(
        "pointermove",
        (e) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(0)}px`);
          el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(0)}px`);
        },
        { passive: true }
      );
    });
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateScrollEffects);
      }
    },
    { passive: true }
  );
  window.addEventListener("resize",updateScrollEffects);
  updateScrollEffects();

  /* --------------------------------------------------------------------------
     2. ADAPTIVE HEADER THEME (DARK <-> LIGHT SECTIONS)
     -------------------------------------------------------------------------- */
  const header = document.getElementById("siteHeader");
  const themedSections = Array.from(document.querySelectorAll("section[data-theme]"));

  function updateHeaderTheme() {
    if (!header || !themedSections.length) return;
    header.classList.toggle("scrolled",window.scrollY>85);
    const probeY = 78;
    let activeTheme = "dark";
    for (const sec of themedSections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= probeY && r.bottom > probeY) {
        activeTheme = sec.dataset.theme || "dark";
        break;
      }
    }
    header.classList.toggle("is-light", activeTheme === "light");
    header.classList.toggle("is-dark", activeTheme !== "light");
  }

  window.addEventListener("scroll", updateHeaderTheme, { passive: true });
  window.addEventListener("resize", updateHeaderTheme);
  updateHeaderTheme();

  /* --------------------------------------------------------------------------
     Формы на сайте
     -------------------------------------------------------------------------- */
  // Lead form
  const ROLE_CONFIG = {
    business: {
      label: "Бизнес",
      orgPh: "Название организации",
      msgPh: "Какую задачу хотите решить?",
      defaultTopic: ""
    },
    gov: {
      label: "Государство",
      orgPh: "Название ведомства",
      msgPh: "Какую задачу нужно решить вашему ведомству или региону?",
      defaultTopic: "Государственные системы"
    },
    partner: {
      label: "Партнер",
      orgPh: "Название компании или вуза",
      msgPh: "Что вы предлагаете сделать вместе?",
      defaultTopic: "Партнерство"
    }
  };

  const roleTabs = Array.from(document.querySelectorAll(".role-tab"));
  const formRoleInput = document.getElementById("formRole");
  const leadOrgInput = document.getElementById("leadOrg");
  const leadMsgInput = document.getElementById("leadMessage");
  const formIndustryInput = document.getElementById("formIndustry");

  roleTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const cfg = ROLE_CONFIG[tab.dataset.role];
      if (!cfg) return;
      roleTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-pressed", String(active));
      });
      if (formRoleInput) formRoleInput.value = cfg.label;
      if (leadOrgInput) leadOrgInput.placeholder = cfg.orgPh;
      if (leadMsgInput) leadMsgInput.placeholder = cfg.msgPh;
      selectTopic(cfg.defaultTopic);
      if (tab.dataset.role==="gov") formIndustryInput.value="Госсектор";
      else if (formIndustryInput.value==="Госсектор") formIndustryInput.value="";
      updateExample();
    });
  });

  const formTopicInput = document.getElementById("formTopic");
  const leadForm = document.getElementById("leadForm");
  const formStatus = document.getElementById("formStatus");

  function selectTopic(topicName) {
    if (formTopicInput && Array.from(formTopicInput.options).some(option => option.value === topicName)) {
      formTopicInput.value = topicName;
    }
  }

  // Only change the example. The visitor's draft stays intact.
  const industryExamples = {
    "Сельское хозяйство": ["Системная интеграция", "Хотим передавать сведения об урожае из 1С в ФГИС Зерно."],
    "Переработка": ["Заказная разработка", "Нужна программа, чтобы по партии продукции найти поставщика сырья."],
    "Логистика": ["Системная интеграция", "Хотим передавать вес партии в документы на отгрузку."],
    "Рыбное хозяйство": ["Системная интеграция", "Хотим вести учет кормления рыбы по садкам."],
    "Химическая промышленность": ["Системная интеграция", "Нужно связать производственный учет с системой склада."]
  };
  const topicExamples = {
    "Отраслевая экспертиза": "Что вы хотите выяснить или изменить?",
    "Анализ производства": "Хотим понять, почему выросли затраты на гектар.",
    "Анализ рынков": "Хотим сравнить спрос на нашу продукцию в нескольких странах.",
    "Обучение специалистов": "Хотим провести занятия на тренажерах АгроАкадемии.",
    "Стратегия цифровизации": "Хотим определить, какие задачи хозяйства решать в первую очередь.",
    "Подбор и оценка программ": "Нужно сравнить программы для производственного учета.",
    "Заказная разработка": "Хотим перенести учет из старой программы в веб-приложение.",
    "Системная интеграция": "Хотим связать складскую программу с 1С.",
    "Импортозамещение": "Ищем российскую замену программе складского учета.",
    "ИИ и работа с данными": "Хотим сравнивать версии договоров автоматически.",
    "Кибербезопасность": "Хотим проверить, как защищены системы на наших производственных площадках.",
    "Государственные системы": ROLE_CONFIG.gov.msgPh,
    "Партнерство": ROLE_CONFIG.partner.msgPh,
    "Другой вопрос": "С чем вам нужна помощь?"
  };
  function updateExample() {
    const example = industryExamples[formIndustryInput.value];
    const topic = formTopicInput.value;
    const role = document.querySelector(".role-tab.is-active")?.dataset.role || "business";
    leadMsgInput.placeholder = example && topic === example[0]
      ? example[1] : topicExamples[topic] || ROLE_CONFIG[role].msgPh;
  }
  formIndustryInput?.addEventListener("change", updateExample);
  // Only release an automatically chosen topic when switching to a general CTA.
  let suggestedTopic = "";
  formTopicInput?.addEventListener("change", () => {
    suggestedTopic = "";
    updateExample();
  });
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest('[data-prefill], .mobile-cta, .inner-cta');
    if (!trigger || !formTopicInput || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (trigger.dataset.industry) {
      document.querySelector('.role-tab[data-role="business"]').click();
      formIndustryInput.value = trigger.dataset.industry;
    }
    const topic = trigger.dataset.prefill;
    if (topic && topic !== "Обсуждение проекта") {
      selectTopic(topic);
      suggestedTopic = formTopicInput.value === topic ? topic : "";
    } else if (suggestedTopic && formTopicInput.value === suggestedTopic) {
      const role = document.querySelector(".role-tab.is-active")?.dataset.role || "business";
      selectTopic(ROLE_CONFIG[role].defaultTopic);
      suggestedTopic = "";
    }
    updateExample();
  });

  /* --------------------------------------------------------------------------
     7. HEADER NAVIGATION
     -------------------------------------------------------------------------- */
  const burgerBtn = document.getElementById("burgerBtn");
  const mobileMenu = document.getElementById("mobileMenu");
  const desktop = matchMedia("(min-width:901px)");
  const aboutLink = header?.querySelector('.main-nav a:is([href="about.html"],[href="../about.html"],[href="../../about.html"])');
  const mobileAbout = mobileMenu?.querySelector('a:is([href="about.html"],[href="../about.html"],[href="../../about.html"])');

  if (aboutLink) {
    const company = document.createElement("div");
    company.className = "company-nav";
    aboutLink.before(company);
    company.append(aboutLink);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "company-toggle";
    toggle.setAttribute("aria-label", "Разделы о компании");
    toggle.setAttribute("aria-expanded", "false");
    const links = document.createElement("div");
    links.id = "companyLinks";
    links.className = "company-links";
    links.hidden = true;
    toggle.setAttribute("aria-controls", links.id);
    company.append(toggle, links);

    const pages = [
      ["integrator.html", "ИТ-интегратор"],
      ["expertise.html", "Центр компетенций"]
    ];
    for (const [href, label] of pages) {
      const link = document.createElement("a");
      link.href = new URL(href, document.querySelector('script[src*="app.js"]').src).href;
      link.textContent = label;
      const current = link.pathname === location.pathname;
      const inSection = href === "expertise.html" && location.pathname.endsWith("/expertise-sowing.html");
      if (current || inSection) {
        link.classList.add("is-current");
        link.setAttribute("aria-current", current ? "page" : "location");
        company.classList.add("has-current");
      }
      links.append(link);
    }
    if (mobileAbout) {
      const mobileLinks = links.cloneNode(true);
      mobileLinks.removeAttribute("id");
      mobileLinks.hidden = false;
      mobileLinks.className = "mobile-company-links";
      for (const link of mobileLinks.children) link.classList.add("mobile-link");
      mobileAbout.after(mobileLinks);
    }

    let hoverTimer;
    let preview = false;
    function showLinks(open, hover = false) {
      clearTimeout(hoverTimer);
      preview = hover;
      links.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    }
    company.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(hoverTimer);
      if (links.hidden) hoverTimer = setTimeout(() => showLinks(true, true), 120);
    });
    company.addEventListener("pointerleave", () => {
      clearTimeout(hoverTimer);
      if (preview && !links.contains(document.activeElement)) {
        hoverTimer = setTimeout(() => showLinks(false), 160);
      }
    });
    toggle.addEventListener("click", () => showLinks(links.hidden || preview));
    toggle.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      showLinks(true);
      (event.key === "ArrowDown" ? links.firstElementChild : links.lastElementChild).focus();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || links.hidden) return;
      showLinks(false);
      if (company.contains(document.activeElement)) toggle.focus();
    });
    company.addEventListener("focusout", event => {
      if (!company.contains(event.relatedTarget)) showLinks(false);
    });
    document.addEventListener("click", event => {
      if (!company.contains(event.target) || event.target.closest("a")) showLinks(false);
    });
    desktop.addEventListener("change", () => showLinks(false));
  }

  desktop.addEventListener("change", closeMobileMenu);
  function closeMobileMenu() {
    if (!mobileMenu || !burgerBtn) return;
    mobileMenu.classList.remove("is-open");
    mobileMenu.setAttribute("aria-hidden", "true");
    burgerBtn.setAttribute("aria-expanded", "false");burgerBtn.setAttribute("aria-label","Открыть меню");
  }

  if (burgerBtn && mobileMenu) {
    burgerBtn.setAttribute("aria-controls", mobileMenu.id);
    burgerBtn.addEventListener("click", () => {
      const open = !mobileMenu.classList.contains("is-open");
      mobileMenu.classList.toggle("is-open", open);
      if (open) mobileMenu.scrollTop = 0;
      mobileMenu.setAttribute("aria-hidden", String(!open));
      burgerBtn.setAttribute("aria-expanded", String(open));burgerBtn.setAttribute("aria-label",open?"Закрыть меню":"Открыть меню");
    });
    mobileMenu.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", closeMobileMenu);
    });
  }

  /* --------------------------------------------------------------------------
     8. SCROLL REVEAL OBSERVER
     -------------------------------------------------------------------------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  /* --------------------------------------------------------------------------
     9. VERTICAL SECTION RAIL + MAGNETIC CTA
     -------------------------------------------------------------------------- */
  const sectionRail = document.getElementById("sectionRail");
  const railLinks = Array.from(document.querySelectorAll(".rail-item"));
  const railIds = railLinks.map((a) => a.dataset.rail).filter(Boolean);

  function updateRail() {
    if (!sectionRail || !railLinks.length) return;
    const probeY = window.innerHeight * 0.42;
    let activeId = railIds[0];
    let activeTheme = "dark";
    for (const id of railIds) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      const r = sec.getBoundingClientRect();
      if (r.top <= probeY && r.bottom > probeY) {
        activeId = id;
        activeTheme = sec.dataset.theme || "dark";
        break;
      }
    }
    sectionRail.classList.toggle("is-light", activeTheme === "light");
    sectionRail.classList.toggle("is-dark", activeTheme !== "light");
    railLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.rail === activeId));
  }
  window.addEventListener("scroll", updateRail, { passive: true });
  window.addEventListener("resize", updateRail);
  updateRail();

  // Magnetic pull on flagship buttons (4-5px subtle tactile response)
  if (!reducedMotion && window.innerWidth > 900) {
    document.querySelectorAll(".btn-primary, .btn-header, .btn-dark-solid").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 9;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 7;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  // Role pre-select trigger from CTA buttons (e.g., Partner CTA on /contacts.html)
  document.addEventListener("click", (e) => {
    const roleBtn = e.target.closest("[data-role-select]");
    if (roleBtn) {
      const selVal = String(roleBtn.dataset.roleSelect || "");
      const escVal = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(selVal) : selVal.replace(/[^a-z0-9_-]/gi, "");
      const targetTab = escVal ? document.querySelector(`.role-tab[data-role="${escVal}"]`) : null;
      if (targetTab) targetTab.click();
    }
  });


  // Copy buttons for office address & requisites (/contacts.html)
  document.querySelectorAll(".js-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      let text = btn.dataset.copyText || "";
      if (!text && btn.dataset.copyTarget) {
        const el = document.getElementById(btn.dataset.copyTarget);
        if (el) text = el.innerText.trim();
      }
      if (!text) return;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        const prev = btn.dataset.origLabel || btn.textContent;
        btn.dataset.origLabel = prev;
        btn.textContent = "Скопировано ✓";
        btn.classList.add("is-copied");
        window.setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove("is-copied");
        }, 2200);
      } catch (err) {
        btn.textContent="Выделите и скопируйте данные ниже";
      }
    });
  });

  // Вспомогательная работа с настройками cookie (152-ФЗ, баннер по образцу Тильды АПЦ)
  const COOKIE_STORAGE_KEY = "apc_cookie_consent";
  function readCookieConsent() {
    try {
      const raw = localStorage.getItem(COOKIE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }
  function syncUtmWithConsent(consent) {
    try {
      if (consent && consent.marketing === false && consent.analytics === false) {
        ["apc_utm_source", "apc_utm_medium", "apc_utm_campaign"].forEach((k) => sessionStorage.removeItem(k));
        return;
      }
      const sp = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign"].forEach((k) => {
        const v = sp.get(k);
        if (v) sessionStorage.setItem("apc_" + k, v.slice(0, 120));
      });
    } catch (_) {}
  }
  syncUtmWithConsent(readCookieConsent());

  if (leadForm) {
    const EMAIL_RE = /^[A-Za-z0-9А-Яа-яЁё!#$%&'*+/=?^_`{|}~-](?:[A-Za-z0-9А-Яа-яЁё.!#$%&'*+/=?^_`{|}~-]{0,62}[A-Za-z0-9А-Яа-яЁё!#$%&'*+/=?^_`{|}~-])?@[A-Za-z0-9А-Яа-яЁё](?:[A-Za-z0-9А-Яа-яЁё-]{0,61}[A-Za-z0-9А-Яа-яЁё])?(?:\.[A-Za-z0-9А-Яа-яЁё](?:[A-Za-z0-9А-Яа-яЁё-]{0,61}[A-Za-z0-9А-Яа-яЁё])?)*\.[A-Za-zА-Яа-яЁё]{2,24}$/;

    const isValidEmail = (val) => {
      const c = String(val || "").trim();
      if (!c || c.length > 160 || c.includes("..")) return false;
      return EMAIL_RE.test(c);
    };

    const isValidPhone = (val) => {
      const c = String(val || "").trim();
      if (!c || c.length > 40) return false;
      if (!/^\+?[\d\s()\-]+$/.test(c)) return false;
      if (c.split("(").length !== c.split(")").length) return false;
      const digits = c.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) return false;
      if (new Set(digits.split("")).size < 3) return false;
      if (c.startsWith("+7") || (!c.startsWith("+") && digits.length === 11 && (digits[0] === "7" || digits[0] === "8"))) {
        return digits.length === 11 && "3489".includes(digits[1]);
      }
      if (!c.startsWith("+")) {
        return digits.length === 10 && "3489".includes(digits[0]);
      }
      return true;
    };

    const nameInput = document.getElementById("leadName");
    const contactInput = document.getElementById("leadContact");
    const consentInput = document.getElementById("leadConsent");
    const marketingInput = document.getElementById("leadConsentMarketing");
    const touched = { name: false, contact: false, consent: false };

    const setFieldError = (inputEl, wrapId, errId, msg, invalidCls = "is-invalid") => {
      const wrap = document.getElementById(wrapId) || inputEl?.closest(".field, .form-consent-check");
      const errEl = document.getElementById(errId);
      if (wrap) wrap.classList.toggle(invalidCls, Boolean(msg));
      if (inputEl) {
        if (msg) inputEl.setAttribute("aria-invalid", "true");
        else inputEl.removeAttribute("aria-invalid");
      }
      if (errEl) errEl.textContent = msg || "";
    };

    const validateNameField = () => {
      const val = String(nameInput?.value || "").trim();
      const msg = val ? "" : "Обязательное поле";
      setFieldError(nameInput, "wrapLeadName", "errLeadName", msg, "is-invalid");
      return !msg;
    };

    const validateContactField = () => {
      const tel = String(contactInput?.value || "").trim();
      let msg = "";
      if (!tel) {
        msg = "Обязательное поле";
      } else if (!(isValidEmail(tel) || isValidPhone(tel))) {
        msg = "Укажите корректный телефон с кодом (например, +7 999 123-45-67) или рабочую почту";
      }
      setFieldError(contactInput, "wrapLeadContact", "errLeadContact", msg, "is-invalid");
      return !msg;
    };

    const validateConsentField = () => {
      const ok = Boolean(consentInput && consentInput.checked);
      const msg = ok ? "" : "Обязательное поле — отметьте согласие на обработку персональных данных";
      setFieldError(consentInput, "wrapConsentPdn", "errLeadConsent", msg, "is-missing");
      return ok;
    };

    nameInput?.addEventListener("blur", () => {
      touched.name = true;
      validateNameField();
    });
    nameInput?.addEventListener("input", () => {
      if (touched.name || document.getElementById("wrapLeadName")?.classList.contains("is-invalid")) {
        validateNameField();
      }
      if (formStatus) formStatus.textContent = "";
    });

    contactInput?.addEventListener("blur", () => {
      touched.contact = true;
      validateContactField();
    });
    contactInput?.addEventListener("input", () => {
      if (touched.contact || document.getElementById("wrapLeadContact")?.classList.contains("is-invalid")) {
        validateContactField();
      }
      if (formStatus) formStatus.textContent = "";
    });

    consentInput?.addEventListener("change", () => {
      touched.consent = true;
      validateConsentField();
      if (formStatus) formStatus.textContent = "";
    });

    leadForm.addEventListener("submit", event => {
      event.preventDefault();
      touched.name = true;
      touched.contact = true;
      touched.consent = true;

      const okName = validateNameField();
      const okContact = validateContactField();
      const okConsent = validateConsentField();

      if (!okName || !okContact || !okConsent) {
        const contactVal = String(contactInput?.value || "").trim();
        if (okName && contactVal && !okContact) {
          formStatus.textContent = "Проверьте формат телефона или электронной почты.";
        } else {
          formStatus.textContent = "Пожалуйста, заполните все обязательные поля.";
        }
        formStatus.classList.add("is-error");
        const firstBad = !okName ? nameInput : (!okContact ? contactInput : consentInput);
        firstBad?.focus();
        return;
      }

      const f = Object.fromEntries(new FormData(leadForm));
      const tel = String(f.contact || "").trim();

      // This static copy opens a draft. Only the visitor can send the email.
      const body = [
        f.role, f.industry, f.topic, String(f.message || "").trim(),
        String(f.name || "").trim(), String(f.org || "").trim(), tel,
        "Согласие на обработку персональных данных дано.",
        marketingInput?.checked ? "Согласие на получение рассылки дано." : ""
      ].filter(Boolean).join("\r\n");
      formStatus.classList.remove("is-error");
      formStatus.textContent = "Отправьте письмо в почтовой программе. Если она не открылась, напишите на sales@agropromcifra.ru. Текст остался в форме.";
      location.href = "mailto:sales@agropromcifra.ru?subject=" + encodeURIComponent(f.topic || "Обсуждение проекта") + "&body=" + encodeURIComponent(body);
    });
  }
  // Contextual calls near the start of the page open the same form in a side panel.
  // Keeping the original node preserves edits, role selection and field validation.
  const panelLinks = '.site-header .btn-header, .mobile-menu .mobile-cta, #heroSection a, #scale a, #industries a, .task-invite a, .press-inline-cta a[href$="#contact"]';
  const drawer = document.createElement('dialog');
  drawer.id = 'leadDrawer';
  drawer.setAttribute('aria-labelledby', 'leadDrawerTitle');
  drawer.innerHTML = '<div class="lead-sheet"><div class="sheet-head"><h2 id="leadDrawerTitle">Обсудить проект</h2><button class="sheet-close" aria-label="Закрыть форму" type="button"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m5 5 14 14m0-14L5 19"/></svg></button></div></div>';
  if (leadForm) document.body.append(drawer);
  const marker = document.createComment("lead form location");
  const dismiss = drawer.querySelector('button');
  let opener = null;
  let closing = false;
  function showLead(link) {
    if (drawer.open || !leadForm) return;
    opener = link.closest('.mobile-menu') ? burgerBtn : link;
    closeMobileMenu();
    drawer.querySelector('h2').textContent = link.dataset.industry || link.closest('.task-invite') ? 'Обсудить задачу' : 'Обсудить проект';
    leadForm.before(marker);
    drawer.firstElementChild.append(leadForm);
    if (link.dataset.roleSelect === 'partner') leadForm.querySelector('[data-role="partner"]')?.click();
    drawer.showModal();
    drawer.scrollTop = 0;
    dismiss.focus({preventScroll:true});
  }
  function hideLead() {
    if (closing || !drawer.open) return;
    closing = true;
    const finish = () => {
      drawer.close();
      marker.replaceWith(leadForm);
      drawer.classList.remove('leaving');
      closing = false;
      opener?.focus({preventScroll:true});
    };
    drawer.classList.add('leaving');
    const exit = drawer.getAnimations().find(a => a.animationName === 'sheet-out');
    if (exit) exit.finished.then(finish, finish);
    else finish();
  }
  dismiss.addEventListener('click',hideLead);
  drawer.addEventListener('cancel',e=>{e.preventDefault();hideLead()});
  drawer.addEventListener('click',e=>{if(e.target===drawer)hideLead()});
  document.querySelectorAll('a[href$="#contact"]:not(.rail-item)').forEach(link=>{
    const opens = leadForm && link.matches(panelLinks);
    if (opens) {
      link.setAttribute('aria-haspopup','dialog');
      link.setAttribute('aria-controls',drawer.id);
    }
    link.addEventListener('click',ev=>{
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
      if (opens) {
        ev.preventDefault();
        showLead(link);
      } else if (leadForm && window.innerWidth<=900 && link.getAttribute("href")==="#contact") {
        ev.preventDefault();
        location.hash="leadForm";
        leadForm.scrollIntoView({block:"start"});
      }
    });
  });
  window.addEventListener("keydown",ev=>{
    if(ev.key==="Escape" && mobileMenu?.classList.contains("is-open")){closeMobileMenu();burgerBtn?.focus()}
  });
  // Старый адрес формы в Craftum открывает тот же диалог, что кнопка услуги.
  const serviceAction = document.getElementById("n-1cbea33f-df5a-4df7-a102-ad2a32c738d0")
    || document.querySelector('.press-inline-cta a[href="#contact"]');
  if (serviceAction && leadForm) {
    const followAction = () => {
      if ((serviceAction.id && location.hash === "#" + serviceAction.id) || location.hash === "#contact") {
        showLead(serviceAction);
      } else if (opener === serviceAction) {
        hideLead();
      }
    };
    window.addEventListener("hashchange", followAction);
    followAction();
  }
  const docBox=document.querySelector("#policy");
  function documentRoute(){
    if(!docBox)return;
    const part=location.hash.slice(1);
    const target=[...docBox.querySelectorAll("article")].find(el=>el.dataset.doc===part);
    if(!target){if(docBox.open)docBox.close();return;}
    docBox.querySelectorAll("article").forEach(el=>el.hidden=el!==target);
    docBox.setAttribute("aria-label",target.querySelector("h2").textContent);
    if(!docBox.open)docBox.showModal();
    docBox.scrollTop=0;
  }
  function closeDoc(){
    if(!docBox)return;
    if(history.state?.doc)history.back();
    else{history.replaceState(null,"",location.pathname+location.search);docBox.close()}
  }
  document.addEventListener("click",ev=>{
    const link=ev.target.closest("a[data-policy]");
    if(!link||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
    ev.preventDefault();
    ev.stopPropagation();
    history.pushState({doc:true},"",link.hash);
    documentRoute();
  });
  if(docBox){
    docBox.querySelector("button").onclick=closeDoc;
    docBox.oncancel=ev=>{ev.preventDefault();ev.stopPropagation();closeDoc()};
    docBox.onclick=ev=>{if(ev.target===docBox)closeDoc()};
    window.addEventListener("popstate",documentRoute);
    documentRoute();
  }

  /* --------------------------------------------------------------------------
     11. COOKIE-БАННЕР И ПАРАМЕТРЫ COOKIE (ПО ОБРАЗЦУ ТИЛЬДОВСКОЙ ВЕРСИИ АПЦ)
     -------------------------------------------------------------------------- */
  (function initCookieBanner() {
    if (document.getElementById("cookieBanner")) return;
    const banner = document.createElement("aside");
    banner.id = "cookieBanner";
    banner.className = "cookie-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Уведомление об использовании файлов cookie");
    banner.hidden = true;
    banner.innerHTML = `
      <div class="cookie-view-main" id="cookieViewMain">
        <div class="cookie-banner-title">Мы используем файлы cookie</div>
        <p class="cookie-banner-text">Мы используем файлы cookie, чтобы сайт работал корректно, обеспечивать удобство навигации и анализировать использование сайта. Продолжая пользоваться сайтом, вы соглашаетесь с использованием файлов cookie.</p>
        <p class="cookie-banner-links">Подробнее — в <a data-policy="" href="#cookies">Согласии на сбор данных с использованием файлов cookie</a> и <a data-policy="" href="#privacy">Политике обработки персональных данных</a>.</p>
        <div class="cookie-banner-actions">
          <button type="button" class="cookie-btn cookie-btn-accept" data-cookie-act="accept">Принять</button>
          <button type="button" class="cookie-btn cookie-btn-reject" data-cookie-act="reject">Отказаться</button>
          <button type="button" class="cookie-btn cookie-btn-prefs" data-cookie-act="prefs">Настроить cookie</button>
        </div>
      </div>
      <div class="cookie-view-prefs" id="cookieViewPrefs" hidden>
        <div class="cookie-banner-title">Параметры cookie</div>
        <p class="cookie-banner-text">Файлы cookie, необходимые для корректной работы сайта, всегда включены. Другие файлы cookie можно настроить.</p>
        <div class="cookie-prefs-list">
          <label class="cookie-pref-item is-locked">
            <span><strong>Основные файлы cookie</strong><small>Всегда включены</small></span>
            <input type="checkbox" checked disabled>
          </label>
          <label class="cookie-pref-item">
            <span><strong>Аналитические файлы cookie</strong><small>Статистика посещаемости и навигации</small></span>
            <input type="checkbox" id="ckAnalytics">
          </label>
          <label class="cookie-pref-item">
            <span><strong>Рекламные файлы cookie</strong><small>Учёт источников перехода</small></span>
            <input type="checkbox" id="ckMarketing">
          </label>
        </div>
        <div class="cookie-banner-actions">
          <button type="button" class="cookie-btn cookie-btn-accept" data-cookie-act="save-prefs">Подтвердить</button>
          <button type="button" class="cookie-btn cookie-btn-prefs" data-cookie-act="back">Назад</button>
        </div>
      </div>
    `;
    document.body.appendChild(banner);

    const viewMain = banner.querySelector("#cookieViewMain");
    const viewPrefs = banner.querySelector("#cookieViewPrefs");
    const ckAnalytics = banner.querySelector("#ckAnalytics");
    const ckMarketing = banner.querySelector("#ckMarketing");

    function saveChoice(analytics, marketing, mode) {
      const payload = {
        essential: true,
        analytics: Boolean(analytics),
        marketing: Boolean(marketing),
        mode,
        updated_at: new Date().toISOString()
      };
      try {
        localStorage.setItem(COOKIE_STORAGE_KEY, JSON.stringify(payload));
      } catch (_) {}
      syncUtmWithConsent(payload);
      banner.hidden = true;
    }

    function openBanner(inPrefsMode = false) {
      const saved = readCookieConsent();
      ckAnalytics.checked = saved ? Boolean(saved.analytics) : false;
      ckMarketing.checked = saved ? Boolean(saved.marketing) : false;
      viewMain.hidden = inPrefsMode;
      viewPrefs.hidden = !inPrefsMode;
      banner.hidden = false;
    }

    banner.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cookie-act]");
      if (!btn) return;
      const act = btn.dataset.cookieAct;
      if (act === "accept") saveChoice(true, true, "all");
      else if (act === "reject") saveChoice(false, false, "essential");
      else if (act === "prefs") {
        viewMain.hidden = true;
        viewPrefs.hidden = false;
      } else if (act === "back") {
        viewPrefs.hidden = true;
        viewMain.hidden = false;
      } else if (act === "save-prefs") {
        saveChoice(ckAnalytics.checked, ckMarketing.checked, "custom");
      }
    });

    // Кнопка «Настроить cookie» в подвале для повторного открытия параметров в любой момент
    const footerLegal = document.querySelector(".footer-legal-links");
    if (footerLegal && !footerLegal.querySelector("[data-open-cookie-prefs]")) {
      const trig = document.createElement("button");
      trig.type = "button";
      trig.className = "footer-cookie-trigger";
      trig.setAttribute("data-open-cookie-prefs", "");
      trig.textContent = "Настроить cookie";
      trig.addEventListener("click", () => openBanner(true));
      const cookieDocLink = footerLegal.querySelector('a[href="#cookies"]');
      if (cookieDocLink) cookieDocLink.after(trig);
      else footerLegal.appendChild(trig);
    }

    if (!readCookieConsent()) {
      openBanner(false);
    }
  })();
})();
