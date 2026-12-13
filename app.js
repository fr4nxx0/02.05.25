(function () {
  let config = structuredClone(window.DEFAULT_CARD_CONFIG);
  let enteredCode = "";
  let activeScreenId = "screen-lock";
  let tvOpen = false;
  let tvChannel = 2;
  let kissCount = 0;
  let cassettes = [];
  let selectedCassette = null;
  let cassetteMotion = null;
  let seekPreviewTrackIndex = null;
  let miniPlayerVisiblePref = true;
  let miniPlayerDismissed = false;

  const $ = (id) => document.getElementById(id);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function darkenHex(hex, amount = 32) {
    const clean = String(hex || "#d96b83").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#b84a64";
    const num = parseInt(clean, 16);
    const r = Math.max(0, ((num >> 16) & 255) - amount);
    const g = Math.max(0, ((num >> 8) & 255) - amount);
    const b = Math.max(0, (num & 255) - amount);
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  }

  function applyTheme() {
    const t = config.theme || {};
    document.body.dataset.palette = t.palette || "rose-cream";

    const accent = t.accentColor || "#d96b83";
    document.documentElement.style.setProperty("--rose", accent);
    document.documentElement.style.setProperty("--rose-deep", darkenHex(accent, 34));

    const handFont = t.handFont || "Caveat";
    const fallback = handFont === "Caveat" ? "cursive" : handFont === "Cormorant Garamond" ? "Georgia, serif" : "sans-serif";
    document.documentElement.style.setProperty("--font-hand", `"${handFont}", ${fallback}`);

    const params = new URLSearchParams(window.location.search);
    const forceEdit = params.get("edit") === "1";
    const forceView = params.get("view") === "1";
    const hideBtn = forceView || (t.hideEditButton && !forceEdit);
    $("open-customizer-btn").classList.toggle("hidden", Boolean(hideBtn));
  }

  /* ---------- SVG-иллюстрации ---------- */

  function getMascotSvg(happy) {
    if (happy) {
      return `
        <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="32" cy="36" rx="11" ry="24" transform="rotate(-24 32 36)" fill="#fff" stroke="#3c262d" stroke-width="3"/>
          <ellipse cx="88" cy="36" rx="11" ry="24" transform="rotate(24 88 36)" fill="#fff" stroke="#3c262d" stroke-width="3"/>
          <ellipse cx="60" cy="58" rx="34" ry="27" fill="#fff" stroke="#3c262d" stroke-width="3"/>
          <circle cx="46" cy="54" r="3.6" fill="#3c262d"/>
          <circle cx="74" cy="54" r="3.6" fill="#3c262d"/>
          <ellipse cx="38" cy="61" rx="5.5" ry="3.5" fill="#f6a7ba"/>
          <ellipse cx="82" cy="61" rx="5.5" ry="3.5" fill="#f6a7ba"/>
          <path d="M53 62 Q60 69 67 62" stroke="#3c262d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <path d="M56 26 L60 18 L64 26 L72 28 L65 34 L67 42 L60 37 L53 42 L55 34 L48 28 Z" fill="#ffd97d" opacity="0.9"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="30" cy="40" rx="11" ry="23" transform="rotate(-34 30 40)" fill="#fff" stroke="#3c262d" stroke-width="3"/>
        <ellipse cx="90" cy="40" rx="11" ry="23" transform="rotate(34 90 40)" fill="#fff" stroke="#3c262d" stroke-width="3"/>
        <ellipse cx="60" cy="58" rx="34" ry="27" fill="#fff" stroke="#3c262d" stroke-width="3"/>
        <path d="M41 53 Q46 57 51 53" stroke="#3c262d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M69 53 Q74 57 79 53" stroke="#3c262d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <ellipse cx="44" cy="62" rx="2.5" ry="4" fill="#9bd0f5"/>
        <ellipse cx="76" cy="62" rx="2.5" ry="4" fill="#9bd0f5"/>
        <path d="M54 67 Q60 62 66 67" stroke="#3c262d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      </svg>`;
  }

  /* ---------- Дождь из разноцветных лепестков ---------- */

  let petalAnimId = null;

  function startPetalShower(originX, originY) {
    if (reducedMotion.matches) return;
    const canvas = $("petal-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    canvas.classList.remove("hidden");

    const colors = [
      "#f48ca8", // нежно-розовый пион
      "#ffd0dc", // светлая сакура
      "#f7a48a", // кораллово-персиковый
      "#cbb0eb", // сиренево-лавандовый
      "#fff1dc", // сливочно-белый
      "#e26482", // глубокий розовый
      "#fad089"  // тёплый золотистый
    ];

    const w = window.innerWidth;
    const h = window.innerHeight;
    const petals = [];

    // Волна 1: салют лепестков из открытой коробочки
    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.3;
      const speed = 2.4 + Math.random() * 5.2;
      petals.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.2,
        size: 9 + Math.random() * 11,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.09,
        flip: Math.random() * Math.PI * 2,
        vFlip: 0.04 + Math.random() * 0.05,
        swayPhase: Math.random() * Math.PI * 2,
        color: colors[i % colors.length],
        gravity: 0.065
      });
    }

    // Волна 2: густой разноцветный цветочный дождь сверху по всему экрану
    for (let i = 0; i < 95; i++) {
      petals.push({
        x: Math.random() * w,
        y: -20 - Math.random() * h * 0.85,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.6 + Math.random() * 2.5,
        size: 9 + Math.random() * 12,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.06,
        flip: Math.random() * Math.PI * 2,
        vFlip: 0.035 + Math.random() * 0.05,
        swayPhase: Math.random() * Math.PI * 2,
        color: colors[(i + 3) % colors.length],
        gravity: 0.008
      });
    }

    const startTime = performance.now();
    const duration = 5600;
    cancelAnimationFrame(petalAnimId);

    function drawPetal(p, globalAlpha) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(p.flip))));
      ctx.globalAlpha = globalAlpha * 0.92;

      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.95, -s * 0.65, s * 0.9, s * 0.65, 0, s * 0.95);
      ctx.bezierCurveTo(-s * 0.9, s * 0.65, -s * 0.95, -s * 0.65, 0, -s);
      ctx.fillStyle = p.color;
      ctx.fill();

      // Лёгкий блик в центре лепестка
      ctx.beginPath();
      ctx.arc(0, -s * 0.15, s * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      const elapsed = now - startTime;
      const progress = elapsed / duration;
      const globalAlpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (const p of petals) {
        p.swayPhase += 0.03;
        p.vy = Math.min(4.2, p.vy + p.gravity);
        p.vx *= 0.985;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.85;
        p.y += p.vy;
        p.rot += p.vRot;
        p.flip += p.vFlip;

        if (p.y > window.innerHeight + 30 && progress < 0.6) {
          p.y = -20;
          p.x = Math.random() * window.innerWidth;
        }
        drawPetal(p, globalAlpha);
      }

      if (elapsed < duration) {
        petalAnimId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        canvas.classList.add("hidden");
      }
    }

    petalAnimId = requestAnimationFrame(frame);
  }

  function startHugCelebration(originX, originY) {
    const canvas = $("petal-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      canvas.classList.remove("hidden");

      const colors = ["#ff5c8a", "#ff8fab", "#ffd166", "#d499ff", "#ff9e7d", "#fff0f5"];
      const sparks = [];
      for (let i = 0; i < 72; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
        const speed = 4 + Math.random() * 7.5;
        sparks.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 5 + Math.random() * 8,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.14,
          color: colors[i % colors.length],
          isHeart: i % 2 === 0
        });
      }

      const start = performance.now();
      const dur = 2400;
      cancelAnimationFrame(petalAnimId);

      function drawHeart(s, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(s * 0.6, -s * 0.45, s * 1.2, s * 0.25, 0, s);
        ctx.bezierCurveTo(-s * 1.2, s * 0.25, -s * 0.6, -s * 0.45, 0, s * 0.35);
        ctx.fill();
      }

      function step(now) {
        const elapsed = now - start;
        const alpha = elapsed > dur * 0.65 ? Math.max(0, 1 - (elapsed - dur * 0.65) / (dur * 0.35)) : 1;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        for (const sp of sparks) {
          sp.vy += 0.13;
          sp.vx *= 0.99;
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.rot += sp.vRot;

          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rot);
          ctx.globalAlpha = alpha;
          if (sp.isHeart) {
            drawHeart(sp.size, sp.color);
          } else {
            ctx.fillStyle = sp.color;
            ctx.fillRect(-sp.size * 0.5, -sp.size * 0.3, sp.size, sp.size * 0.6);
          }
          ctx.restore();
        }

        if (elapsed < dur) {
          petalAnimId = requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          canvas.classList.add("hidden");
        }
      }
      petalAnimId = requestAnimationFrame(step);
    }

    const phrases = ["Обнимаю крепко ♡", "Скучаю по тебе ♡", "Скоро увидимся ✨", "Ты моё тепло ♡"];
    const text = phrases[(kissCount - 1) % phrases.length];
    const ribbon = document.createElement("div");
    ribbon.className = "hug-ribbon";
    ribbon.textContent = text;
    ribbon.style.left = `${originX + (Math.random() * 60 - 30)}px`;
    ribbon.style.top = `${originY - 12}px`;
    document.body.appendChild(ribbon);
    setTimeout(() => ribbon.remove(), 2100);
  }

  /* ---------- Частицы ---------- */

  function spawnParticles(x, y, count = 14) {
    if (reducedMotion.matches) return;
    const glyphs = ["♡", "✿", "✦", "❀", "💕"];
    const colors = [
      getComputedStyle(document.documentElement).getPropertyValue("--rose").trim() || "#d96b83",
      "#b84a64",
      "#e89ab0",
      "#6a8060",
      "#d48ca0"
    ];
    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.className = "float-particle";
      el.textContent = glyphs[i % glyphs.length];
      el.style.left = `${x + (Math.random() * 90 - 45)}px`;
      el.style.top = `${y + (Math.random() * 36 - 18)}px`;
      el.style.color = colors[i % colors.length];
      el.style.fontSize = `${14 + Math.random() * 16}px`;
      el.style.animationDuration = `${1.1 + Math.random() * 0.9}s`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 2100);
    }
  }

  /* ---------- Экраны ---------- */

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    const target = $(id);
    if (target) {
      target.classList.add("active");
      activeScreenId = id;
    }

    if (id === "screen-lock") {
      document.body.classList.add("theme-lock");
      document.body.classList.remove("theme-paper");
    } else {
      document.body.classList.remove("theme-lock");
      document.body.classList.add("theme-paper");
    }

    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
    syncMiniPlayer();
  }

  /* ---------- Экран 1: Логика пароля ---------- */

  function renderHeartSlots() {
    const container = $("heart-slots");
    const len = String(config.passcode).length;
    container.innerHTML = "";
    for (let i = 0; i < len; i++) {
      const slot = document.createElement("div");
      const digit = enteredCode[i];
      slot.className = "heart-slot" + (digit !== undefined ? " filled" : "");
      slot.textContent = digit !== undefined ? digit : "♡";
      container.appendChild(slot);
    }
  }

  function showCodeModal(isSuccess) {
    const modal = $("code-modal");
    $("code-modal-mascot").innerHTML = getMascotSvg(isSuccess);
    $("code-modal-title").textContent = isSuccess ? config.unlockTitle : config.wrongTitle;
    $("code-modal-text").textContent = isSuccess ? config.unlockText : config.wrongText;
    const btn = $("code-modal-btn");
    btn.textContent = isSuccess ? "Открыть подарок ♡" : "Попробовать снова";
    btn.onclick = () => {
      modal.classList.add("hidden");
      if (isSuccess) {
        showScreen("screen-giftbox");
      } else {
        enteredCode = "";
        renderHeartSlots();
      }
    };
    modal.classList.remove("hidden");
  }

  function handleDigitInput(key) {
    if (activeScreenId !== "screen-lock") return;
    if (!$("code-modal").classList.contains("hidden")) return;
    if (!$("customizer-modal").classList.contains("hidden")) return;

    const targetCode = String(config.passcode);
    if (key === "clear") {
      enteredCode = "";
      window.audioEngine.playKeyClick(0);
      renderHeartSlots();
      return;
    }
    if (key === "del") {
      enteredCode = enteredCode.slice(0, -1);
      window.audioEngine.playKeyClick(1);
      renderHeartSlots();
      return;
    }
    if (!/^\d$/.test(key)) return;
    if (enteredCode.length >= targetCode.length) return;

    enteredCode += key;
    window.audioEngine.playKeyClick(key);
    renderHeartSlots();

    if (enteredCode.length === targetCode.length) {
      setTimeout(() => {
        if (enteredCode === targetCode) {
          window.audioEngine.playUnlock();
          const rect = $("heart-slots").getBoundingClientRect();
          spawnParticles(rect.left + rect.width / 2, rect.top, 22);
          showCodeModal(true);
        } else {
          window.audioEngine.playError();
          const card = document.querySelector(".lock-card");
          card.classList.remove("shake");
          void card.offsetWidth;
          card.classList.add("shake");
          showCodeModal(false);
        }
      }, 180);
    }
  }

  /* ---------- Экран 2: Подарочная коробочка + лепестки ---------- */

  function openMainGiftbox() {
    const btn = $("main-giftbox-btn");
    if (btn.classList.contains("opening")) return;
    btn.classList.add("opening");
    window.audioEngine.playEnvelopeOpen();

    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    spawnParticles(cx, cy, 18);

    setTimeout(() => {
      startPetalShower(cx, cy);
    }, 240);

    setTimeout(() => {
      showScreen("screen-hub");
    }, 1250);

    setTimeout(() => {
      btn.classList.remove("opening");
    }, 1600);
  }

  /* ---------- Подарок 1: Скрапбук + Sharp CRT TV ---------- */

  function renderPhotos() {
    const grid = $("scrapbook-grid");
    grid.innerHTML = "";
    const chWrap = $("tv-channel-buttons");
    chWrap.innerHTML = "";

    const heroIdx = config.photos.findIndex((p) => p.isTvHero);
    tvChannel = heroIdx >= 0 ? heroIdx : 0;

    config.photos.forEach((p, idx) => {
      const card = document.createElement("article");
      card.className = "polaroid-card";
      card.innerHTML = `
        <div class="washi-tape"></div>
        <div class="polaroid-img-wrap">
          <img src="${p.src}" alt="${p.caption}" style="object-position:${p.objectPosition || "center"}" loading="lazy" />
          ${p.isTvHero ? `<span class="tv-badge-overlay">📺 Включить ТВ</span>` : ""}
        </div>
        <div class="polaroid-meta">
          <span>${p.date}</span>
          <span>${p.tag}</span>
        </div>
        <p class="polaroid-caption">${p.caption}</p>
      `;
      card.addEventListener("click", (e) => {
        if (p.isTvHero && e.target.closest(".tv-badge-overlay")) {
          setTvOpen(true);
          selectTvChannel(idx);
          $("crt-tv-stage").scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        openLightbox(p.src, p.caption);
      });
      grid.appendChild(card);

      const chBtn = document.createElement("button");
      chBtn.type = "button";
      chBtn.className = "tv-ch-btn";
      chBtn.dataset.ch = String(idx);
      chBtn.textContent = `CH ${idx + 1}`;
      chWrap.appendChild(chBtn);
    });

    selectTvChannel(tvChannel);
  }

  function setTvOpen(open) {
    tvOpen = open;
    $("crt-tv-stage").classList.toggle("hidden", !tvOpen);
    $("toggle-tv-mode-btn").textContent = tvOpen ? "✕ Скрыть ТВ" : "📺 Ретро-ТВ Sony";
  }

  function selectTvChannel(idx) {
    const photo = config.photos[idx] || config.photos[0];
    if (!photo) return;
    tvChannel = idx;
    $("tv-screen-img").src = photo.src;
    const chLabel = String(idx + 1).padStart(2, "0");
    $("crt-osd").textContent = `CH ${chLabel} · ${String(photo.date || "").toUpperCase()}`;
    $("tv-caption").textContent = photo.caption;
    document.querySelectorAll(".tv-ch-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.ch) === idx);
    });
  }

  function openLightbox(src, caption) {
    $("lightbox-img").src = src;
    $("lightbox-caption").textContent = caption;
    $("photo-lightbox").classList.remove("hidden");
  }

  /* ---------- Подарок 2: Букет ---------- */

  function renderBouquet() {
    const mediaBox = $("bouquet-reveal-media");
    const placeholder = $("bouquet-reveal-placeholder");
    placeholder.classList.remove("is-hidden");
    $("bouquet-reveal-title").textContent = "Нажми на любую карточку ♡";
    $("bouquet-reveal-text").textContent = "В каждой спрятано признание и одна из наших любимых фотографий.";

    // Удаляем старые стикеры, если перерисовываем, и монтируем все 4 сразу (без переключения src и мерцания)
    mediaBox.querySelectorAll(".bouquet-reveal-sticker").forEach((el) => el.remove());

    const renderCol = (containerId, notes) => {
      const col = $(containerId);
      col.innerHTML = "";
      (notes || []).forEach((n) => {
        const stickerImg = document.createElement("img");
        stickerImg.className = "bouquet-reveal-sticker";
        stickerImg.src = n.sticker;
        stickerImg.alt = n.label || "";
        stickerImg.decoding = "async";
        stickerImg.addEventListener("click", () => {
          openLightbox(n.sticker, `${n.label} ♡`);
        });
        mediaBox.appendChild(stickerImg);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "love-pill-btn";
        btn.textContent = n.label;
        btn.addEventListener("click", (e) => {
          document.querySelectorAll(".love-pill-btn").forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
          placeholder.classList.add("is-hidden");
          mediaBox.querySelectorAll(".bouquet-reveal-sticker").forEach((img) => {
            img.classList.toggle("active", img === stickerImg);
          });
          $("bouquet-reveal-title").textContent = `${n.label}\u00A0♡`;
          $("bouquet-reveal-text").textContent = n.detail;
          window.audioEngine.playHeartPop();
          const rect = e.currentTarget.getBoundingClientRect();
          spawnParticles(rect.left + rect.width / 2, rect.top, 12);
        });
        col.appendChild(btn);
      });
    };

    renderCol("bouquet-left-col", config.bouquetLeftNotes);
    renderCol("bouquet-right-col", config.bouquetRightNotes);
  }

  /* ---------- Подарок 3: Кассета ---------- */

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = String(s % 60).padStart(2, "0");
    return `${m}:${rem}`;
  }

  function showTrackPosition(elapsed, duration) {
    const seek = $("track-seek");
    const position = formatTime(Math.min(elapsed, duration));
    const total = formatTime(duration);
    $("track-time-cur").textContent = position;
    $("track-time-dur").textContent = total;
    seek.setAttribute("aria-valuetext", `${position} из ${total}`);
    seek.style.setProperty("--seek-progress", `${Math.min(100, (elapsed / Number(seek.max)) * 100)}%`);
  }

  function setPreviewPhoto(image, photo) {
    image.classList.toggle("hidden", !photo?.src);
    if (photo?.src) {
      image.src = photo.src;
      image.style.objectPosition = photo.objectPosition || "center";
    } else {
      image.removeAttribute("src");
    }
  }

  function renderCassettes() {
    const sides = { A: [], B: [] };
    (config.tracks || []).forEach((track, index) => {
      const side = /^\s*[bб]\s*$/i.test(track.side) || /сторона\s*[бb]|side\s*b/i.test(track.artist) ? "B" : "A";
      sides[side].push({ track, index, side });
    });

    const titles = ["Пока мы порознь", "Ещё один вечер"];
    const photos = [config.photos?.[1], config.letterPhotos?.[0]];
    const collection = $("cassette-collection");
    const tracklist = $("tracklist");
    collection.replaceChildren();
    tracklist.replaceChildren();
    selectedCassette = null;

    cassettes = Array.from({ length: Math.max(sides.A.length, sides.B.length) }, (_, index) => {
      const tracks = [sides.A[index], sides.B[index]].filter(Boolean);
      const number = index + 1;
      const title = titles[index] || `Кассета ${number}`;
      const theme = index % 2 === 0 ? "sage" : "rose";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cassette-choice";
      button.dataset.theme = theme;
      button.innerHTML = `
        <span class="cassette-choice-icon" aria-hidden="true"></span>
        <span><span class="cassette-choice-number">Кассета ${number}</span><strong></strong></span>
      `;
      button.querySelector("strong").textContent = title;
      button.addEventListener("click", () => {
        if (selectedCassette?.number !== number) window.audioEngine.selectTrack(tracks[0].index);
      });
      collection.appendChild(button);

      const group = document.createElement("div");
      group.className = "cassette-tracks";
      tracks.forEach(({ track, index: trackIndex, side }) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "track-row";
        row.dataset.trackIndex = trackIndex;
        row.dataset.side = side;
        row.innerHTML = `
          <span class="track-side">${side === "A" ? "А" : "Б"}</span>
          <span class="track-info"><strong></strong><span></span></span>
          <span class="track-play-circle" aria-hidden="true">▶</span>
        `;
        row.querySelector("strong").textContent = track.title;
        row.querySelector(".track-info span").textContent = (track.artist || "")
          .replace(/^\s*(?:сторона\s*[абab]|side\s*[ab])\s*[·:–—-]\s*/i, "");
        row.addEventListener("click", () => {
          miniPlayerDismissed = false;
          window.audioEngine.togglePlay(trackIndex);
        });
        group.appendChild(row);
      });
      tracklist.appendChild(group);
      return { button, group, number, title, theme, tracks, photo: photos[index] };
    });
  }

  function showCassetteFace(cassette, side, previous) {
    const shell = $("cassette-shell");
    const paint = () => {
      shell.dataset.theme = cassette.theme;
      shell.classList.toggle("side-b", side === "B");
      $("cassette-side-pill").textContent = side === "B" ? "СТОРОНА Б" : "СТОРОНА А";
      $("cassette-label-title").textContent = cassette.title;
      $("cassette-side-badge").textContent = config.dateBadge;
    };

    cassetteMotion?.cancel();
    cassetteMotion = null;
    if (!previous || activeScreenId !== "view-mixtape" || reducedMotion.matches) {
      paint();
      return;
    }

    const switchingTape = previous.number !== cassette.number;
    const direction = cassette.number > previous.number ? 1 : -1;
    const resting = { transform: "none", opacity: 1 };
    const leaving = {
      transform: switchingTape ? `translateX(${-direction * 20}%) translateY(10px) rotateZ(${-direction * 8}deg) scale(0.9)` : "rotateY(88deg) scale(0.97)",
      opacity: 0
    };
    const entering = {
      transform: switchingTape ? `translateX(${direction * 20}%) translateY(-10px) rotateZ(${direction * 8}deg) scale(0.9)` : "rotateY(-88deg) scale(0.97)",
      opacity: 0
    };

    const outgoing = shell.animate([resting, leaving], { duration: 190, easing: "ease-in", fill: "forwards" });
    cassetteMotion = outgoing;
    outgoing.finished.then(() => {
      if (cassetteMotion !== outgoing) return;
      paint();
      outgoing.cancel();
      cassetteMotion = shell.animate([entering, resting], { duration: 300, easing: "cubic-bezier(.2,.8,.25,1)" });
    }, () => {});
  }

  function updateCassette(index) {
    const cassette = cassettes.find(({ tracks }) => tracks.some((entry) => entry.index === index));
    const side = cassette?.tracks.find((entry) => entry.index === index)?.side;
    $("cassette-deck").classList.toggle("hidden", !cassette);
    $("cassette-play").disabled = !cassette;
    $("cassette-turn").disabled = cassette?.tracks.length !== 2;
    if (!cassette) {
      $("cassette-memory").classList.add("hidden");
      return;
    }
    if (selectedCassette?.number === cassette.number && selectedCassette.side === side) return;

    const previous = selectedCassette;
    selectedCassette = { ...cassette, side };
    showCassetteFace(cassette, side, previous);

    cassettes.forEach((item) => {
      item.button.setAttribute("aria-pressed", String(item === cassette));
      item.group.classList.toggle("hidden", item !== cassette);
    });
    $("cassette-turn").setAttribute("aria-label", `Перевернуть на сторону ${side === "A" ? "Б" : "А"}`);

    if (previous?.number !== cassette.number) {
      $("cassette-memory").classList.toggle("hidden", !cassette.photo?.src);
      setPreviewPhoto($("cassette-memory-photo"), cassette.photo);
    }
  }

  function renderMixtape() {
    $("liner-heading").textContent = config.linerNoteHeading;
    $("liner-body").textContent = config.linerNoteText;
    $("liner-sign").textContent = config.linerNoteSign;
    $("drawer-title").textContent = config.secretDrawerTitle;
    $("voice-note-title").textContent = config.voiceNoteTitle;
    $("voice-note-caption").textContent = config.voiceNoteCaption;
    $("drawer-quote").textContent = config.drawerQuote;

    const drawerGrid = $("drawer-mini-photos");
    drawerGrid.innerHTML = "";
    (config.drawerPhotos || []).forEach((p) => {
      const img = document.createElement("img");
      img.src = p.src;
      img.alt = p.alt || "";
      img.addEventListener("click", () => openLightbox(p.src, p.alt || config.drawerQuote));
      drawerGrid.appendChild(img);
    });

    renderCassettes();
    window.audioEngine.setTracks(config.tracks);
  }

  function syncMiniPlayer() {
    const st = {
      isPlaying: window.audioEngine.isPlaying,
      hasStarted: window.audioEngine.hasStarted,
      idx: window.audioEngine.currentTrackIndex
    };
    const pill = $("mini-player-pill");
    const showPill =
      st.hasStarted &&
      miniPlayerVisiblePref &&
      !miniPlayerDismissed &&
      activeScreenId !== "view-mixtape";
    pill.classList.toggle("hidden", !showPill);
    pill.classList.toggle("paused", !st.isPlaying);
    const track = config.tracks[st.idx];
    if (track) {
      $("mini-player-title").textContent = track.title;
    }
    $("mini-player-toggle").textContent = st.isPlaying ? "⏸" : "▶";
    const togglePrefBtn = $("toggle-mini-player-btn");
    if (togglePrefBtn) {
      const enabled = miniPlayerVisiblePref && !miniPlayerDismissed;
      togglePrefBtn.setAttribute("aria-pressed", String(enabled));
      $("mini-player-pref-text").textContent = enabled ? "Мини-плеер: вкл" : "Мини-плеер: выкл";
    }
  }

  function updateAudioUi(state) {
    const shell = $("cassette-shell");
    shell.classList.toggle("playing", state.isPlaying);

    updateCassette(state.currentTrackIndex);
    const activeTrack = window.audioEngine.tracks[state.currentTrackIndex];
    const status = $("cassette-now-playing");
    const statusText = activeTrack?.title || "Добавь музыку на кассету";
    if (status.textContent !== statusText) status.textContent = statusText;
    const playButton = $("cassette-play");
    playButton.textContent = state.isPlaying ? "⏸" : "▶";
    playButton.setAttribute("aria-label", state.isPlaying ? "Поставить на паузу" : "Воспроизвести");

    const seek = $("track-seek");
    seek.disabled = !activeTrack;
    if (seekPreviewTrackIndex !== state.currentTrackIndex || !activeTrack) {
      seekPreviewTrackIndex = null;
      seek.max = String(Math.max(1, Math.ceil(state.duration)));
      seek.value = String(Math.floor(state.elapsed));
      showTrackPosition(seek.valueAsNumber, state.duration);
    }

    const volPct = Math.round((state.volume ?? 0.75) * 100);
    $("cassette-volume-slider").value = String(volPct);
    $("mini-volume-slider").value = String(volPct);
    $("cassette-volume-pct").textContent = `${volPct}%`;

    document.querySelectorAll(".track-row").forEach((row) => {
      const idx = Number(row.dataset.trackIndex);
      const isThis = idx === state.currentTrackIndex;
      row.classList.toggle("active", isThis);
      const icon = row.querySelector(".track-play-circle");
      const playing = isThis && state.isPlaying;
      icon.textContent = playing ? "⏸" : "▶";
      row.setAttribute("aria-pressed", String(playing));
    });

    const wave = $("voice-wave");
    const vBtn = $("voice-note-btn");
    wave.classList.toggle("playing", state.voicePlaying);
    vBtn.textContent = state.voicePlaying ? "⏸" : "▶";

    syncMiniPlayer();
  }

  /* ---------- Подарок 4: Письмо ---------- */

  function renderLetter() {
    $("letter-page-title").textContent = config.letterPageTitle;
    $("letter-prompt").textContent = config.letterPrompt;
    $("letter-greeting").textContent = config.letterGreeting;
    $("letter-closing").textContent = config.letterClosing;
    $("kiss-btn-label").textContent = config.kissButtonText;

    const strip = $("photostrip-attachment");
    strip.innerHTML = `<div class="paperclip"></div>`;
    (config.letterPhotos || []).forEach((p) => {
      const img = document.createElement("img");
      img.src = p.src;
      img.alt = p.alt || "";
      img.addEventListener("click", () => openLightbox(p.src, p.alt || ""));
      strip.appendChild(img);
    });
    const dateSpan = document.createElement("span");
    dateSpan.textContent = config.dateBadge;
    strip.appendChild(dateSpan);

    const pWrap = $("letter-paragraphs");
    pWrap.innerHTML = "";
    (config.letterParagraphs || []).forEach((txt) => {
      const p = document.createElement("p");
      p.textContent = txt;
      pWrap.appendChild(p);
    });
  }

  /* ---------- Обновление всех текстов ---------- */

  function applyConfigToDom() {
    applyTheme();
    $("lock-title").textContent = config.lockTitle;
    $("lock-hint").textContent = config.lockHint;
    $("env-eyebrow").textContent = `${config.forLabel} · ${config.dateBadge}`;
    $("env-title").textContent = config.envelopeTitle;
    $("env-prompt").textContent = config.envelopePrompt;
    $("hub-eyebrow").textContent = `${config.forLabel} · ${config.dateBadge}`;
    $("hub-title").textContent = config.hubTitle;
    $("hub-subtitle").textContent = config.hubSubtitle;
    $("hub-subtitle").classList.toggle("hidden", !config.hubSubtitle);

    const hc = config.hubCards || {};
    const setCard = (openKey, title, desc) => {
      const card = document.querySelector(`.gift-card[data-open="${openKey}"]`);
      if (!card) return;
      if (title) card.querySelector(".gift-name").textContent = title;
      if (desc) card.querySelector(".gift-desc").textContent = desc;
    };
    setCard("photos", hc.photosTitle, hc.photosDesc);
    setCard("bouquet", hc.bouquetTitle, hc.bouquetDesc);
    setCard("mixtape", hc.mixtapeTitle, hc.mixtapeDesc);
    setCard("letter", hc.letterTitle, hc.letterDesc);
    setPreviewPhoto($("hub-photo-first"), config.photos?.[0]);
    setPreviewPhoto($("hub-photo-second"), config.photos?.[1]);

    $("photos-title").textContent = config.photosTitle;
    $("photos-subtitle").textContent = config.photosSubtitle;
    $("bouquet-title").textContent = config.bouquetTitle;
    $("bouquet-subtitle").textContent = config.bouquetSubtitle;
    $("mixtape-eyebrow").textContent = `${config.forLabel} · ${config.dateBadge}`;
    $("mixtape-title").textContent = config.mixtapeTitle;

    renderHeartSlots();
    renderPhotos();
    renderBouquet();
    renderMixtape();
    renderLetter();
  }

  /* ---------- Инициализация ---------- */

  async function init() {
    const saved = await window.postcardStorage.loadSavedConfig();
    if (saved) {
      config = { ...structuredClone(window.DEFAULT_CARD_CONFIG), ...saved };

      // Обновляем только прежние стандартные тексты из сохранённой открытки.
      const defaults = window.DEFAULT_CARD_CONFIG;
      if (config.mixtapeTitle === "Кассета разлуки") config.mixtapeTitle = defaults.mixtapeTitle;
      if (config.hubCards?.mixtapeTitle === "Кассета разлуки") config.hubCards.mixtapeTitle = defaults.hubCards.mixtapeTitle;
      if (config.hubCards?.mixtapeDesc === "Саундтрек для вечеров порознь ") config.hubCards.mixtapeDesc = defaults.hubCards.mixtapeDesc;
      if (config.linerNoteHeading === "ЗАПИСКА К КАССЕТЕ") config.linerNoteHeading = defaults.linerNoteHeading;
      if (config.linerNoteText === "Родная, записал для тебя эту кассету.\n\n\nПросто нажми Play.") {
        config.linerNoteText = defaults.linerNoteText;
      } else if (typeof config.linerNoteText === "string") {
        config.linerNoteText = config.linerNoteText.replace(/^Родная,/, "Машуль,");
      }
      if (config.drawerQuote === "«Считаю вечера до следующей такой прогулки, когда снова смогу тебя обнять»") {
        config.drawerQuote = defaults.drawerQuote;
      }
      const oldTrackIndex = config.tracks.findIndex((track) =>
        track.id === "track-1796164277597" && track.audioUrl === "assets/current-joys-televisions.mp3"
      );
      if (oldTrackIndex !== -1) {
        const sideBTracks = defaults.tracks.filter((track) => track.artist.startsWith("Сторона Б ·"));
        config.tracks.splice(oldTrackIndex, 1, ...structuredClone(sideBTracks));
      }
    }

    window.audioEngine.onStateChange = updateAudioUi;
    applyConfigToDom();

    window.postcardCustomizer.initCustomizer({
      onApply: async (newCfg) => {
        config = newCfg;
        await window.postcardStorage.saveConfig(config);
        enteredCode = "";
        applyConfigToDom();
      },
      onReset: async () => {
        await window.postcardStorage.clearSavedConfig();
        config = structuredClone(window.DEFAULT_CARD_CONFIG);
        enteredCode = "";
        applyConfigToDom();
      }
    });

    // Кейпад и клавиатура
    $("keypad").addEventListener("click", (e) => {
      const btn = e.target.closest(".key-btn");
      if (!btn) return;
      handleDigitInput(btn.dataset.key);
    });

    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "E" || e.key === "e" || e.key === "У" || e.key === "у")) {
        e.preventDefault();
        window.postcardCustomizer.openCustomizerModal(config);
        return;
      }
      if (e.key === "Escape") {
        $("photo-lightbox").classList.add("hidden");
        $("customizer-modal").classList.add("hidden");
        return;
      }
      if (activeScreenId === "screen-lock") {
        if (/^\d$/.test(e.key)) handleDigitInput(e.key);
        if (e.key === "Backspace") handleDigitInput("del");
      }
    });

    // Подарочная коробочка
    $("main-giftbox-btn").addEventListener("click", openMainGiftbox);
    $("main-giftbox-btn").addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMainGiftbox();
      }
    });

    // Карточки подарков
    document.querySelectorAll(".gift-card").forEach((card) => {
      card.addEventListener("click", () => {
        window.audioEngine.playHeartPop();
        const target = card.dataset.open;
        if (target === "letter") {
          $("letter-closed-box").classList.remove("hidden");
          $("letter-open-box").classList.add("hidden");
        }
        showScreen(`view-${target}`);
        if (target === "bouquet") {
          const bView = $("view-bouquet");
          bView.classList.remove("bouquet-blooming");
          void bView.offsetWidth;
          bView.classList.add("bouquet-blooming");
        }
      });
    });

    // Назад
    document.querySelectorAll("[data-back]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("secret-drawer").classList.add("hidden");
        showScreen(`screen-${btn.dataset.back}`);
      });
    });

    // ТВ Sharp
    $("toggle-tv-mode-btn").addEventListener("click", () => setTvOpen(!tvOpen));
    $("tv-channel-buttons").addEventListener("click", (e) => {
      const btn = e.target.closest(".tv-ch-btn");
      if (!btn) return;
      window.audioEngine.playKeyClick(btn.dataset.ch);
      selectTvChannel(Number(btn.dataset.ch));
    });

    // Лайтбокс
    $("lightbox-close").addEventListener("click", () => $("photo-lightbox").classList.add("hidden"));
    $("photo-lightbox").addEventListener("click", (e) => {
      if (e.target.id === "photo-lightbox") $("photo-lightbox").classList.add("hidden");
    });

    // Кассета и глобальный мини-плеер
    $("cassette-play").addEventListener("click", () => {
      miniPlayerDismissed = false;
      window.audioEngine.togglePlay();
    });
    $("cassette-turn").addEventListener("click", () => {
      const flip = selectedCassette?.tracks.find(({ side }) => side !== selectedCassette.side);
      if (flip) window.audioEngine.selectTrack(flip.index);
    });
    $("cassette-memory").addEventListener("click", () => {
      const photo = selectedCassette?.photo;
      if (photo?.src) openLightbox(photo.src, photo.caption || photo.alt || "Наши моменты");
    });
    $("mini-player-toggle").addEventListener("click", () => window.audioEngine.togglePlay());
    $("mini-player-jump").addEventListener("click", () => showScreen("view-mixtape"));
    $("mini-player-close").addEventListener("click", () => {
      miniPlayerDismissed = true;
      syncMiniPlayer();
    });
    $("toggle-mini-player-btn").addEventListener("click", () => {
      if (miniPlayerDismissed || !miniPlayerVisiblePref) {
        miniPlayerDismissed = false;
        miniPlayerVisiblePref = true;
      } else {
        miniPlayerVisiblePref = false;
      }
      syncMiniPlayer();
    });
    const seek = $("track-seek");
    seek.addEventListener("input", () => {
      seekPreviewTrackIndex = window.audioEngine.currentTrackIndex;
      showTrackPosition(seek.valueAsNumber, window.audioEngine.duration);
    });
    seek.addEventListener("change", () => {
      if (seekPreviewTrackIndex === null) return;
      seekPreviewTrackIndex = null;
      window.audioEngine.seek(seek.valueAsNumber);
    });
    const cancelSeekPreview = () => {
      if (seekPreviewTrackIndex === null) return;
      seekPreviewTrackIndex = null;
      window.audioEngine.emit();
    };
    seek.addEventListener("pointercancel", cancelSeekPreview);
    seek.addEventListener("blur", cancelSeekPreview);
    $("cassette-volume-slider").addEventListener("input", (e) => {
      window.audioEngine.setVolume(Number(e.target.value) / 100);
    });
    $("mini-volume-slider").addEventListener("input", (e) => {
      window.audioEngine.setVolume(Number(e.target.value) / 100);
    });
    $("more-drawer-toggle").addEventListener("click", () => {
      window.audioEngine.playHeartPop();
      $("secret-drawer").classList.toggle("hidden");
    });
    $("close-drawer-btn").addEventListener("click", () => $("secret-drawer").classList.add("hidden"));
    $("voice-note-btn").addEventListener("click", () => window.audioEngine.toggleVoiceNote());

    // Письмо
    $("letter-seal-btn").addEventListener("click", (e) => {
      window.audioEngine.playEnvelopeOpen();
      const rect = e.currentTarget.getBoundingClientRect();
      spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
      $("letter-closed-box").classList.add("hidden");
      $("letter-open-box").classList.remove("hidden");
    });

    $("send-kiss-btn").addEventListener("click", (e) => {
      kissCount += 1;
      const btn = e.currentTarget;
      btn.classList.remove("hug-burst");
      void btn.offsetWidth;
      btn.classList.add("hug-burst");
      window.audioEngine.playUnlock();
      const rect = btn.getBoundingClientRect();
      startHugCelebration(rect.left + rect.width / 2, rect.top);
      const counter = $("kiss-counter");
      counter.classList.remove("hidden");
      counter.textContent = `Обнимашек отправлено: ${kissCount} ♡`;
    });

    // Конструктор
    $("open-customizer-btn").addEventListener("click", () => {
      window.postcardCustomizer.openCustomizerModal(config);
    });
    $("close-customizer-btn").addEventListener("click", () => $("customizer-modal").classList.add("hidden"));
    $("customizer-modal").addEventListener("click", (e) => {
      if (e.target.id === "customizer-modal") $("customizer-modal").classList.add("hidden");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
