/**
 * Полноценный 4-вкладочный конструктор открытки:
 * - Вкладка 1: Код, заголовки, названия карточек, цветовая тема, шрифт, режим получателя
 * - Вкладка 2: Все фото (Скрапбук, Букет, Ящичек кассеты, Фотолента письма) + загрузка с ПК
 * - Вкладка 3: Кассета, записка и треклист (пресеты или свой MP3)
 * - Вкладка 4: Письмо и экспорт (скачать готовый config.js / JSON / импорт / сброс)
 */
(function () {
  let draft = null;
  let activeTab = "general";
  let onApplyCallback = null;
  let onResetCallback = null;

  const $ = (id) => document.getElementById(id);

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 300);
  }

  function renderGeneralTab() {
    const t = draft.theme || {};
    const hc = draft.hubCards || {};
    return `
      <div class="cz-section">
        <h4>Оформление и тема</h4>
        <div class="cz-grid-2">
          <label>Цветовая палитра
            <select data-bind="theme.palette">
              <option value="rose-cream" ${t.palette === "rose-cream" ? "selected" : ""}>Нежный крем и роза</option>
              <option value="lavender" ${t.palette === "lavender" ? "selected" : ""}>Лавандовые сумерки</option>
              <option value="peach-sage" ${t.palette === "peach-sage" ? "selected" : ""}>Тёплый персик и шалфей</option>
              <option value="velvet-night" ${t.palette === "velvet-night" ? "selected" : ""}>Ночной бархат (тёмная)</option>
            </select>
          </label>
          <label>Рукописный шрифт
            <select data-bind="theme.handFont">
              <option value="Caveat" ${t.handFont === "Caveat" ? "selected" : ""}>Caveat (живой почерк)</option>
              <option value="Cormorant Garamond" ${t.handFont === "Cormorant Garamond" ? "selected" : ""}>Cormorant (книжная классика)</option>
              <option value="Nunito" ${t.handFont === "Nunito" ? "selected" : ""}>Nunito (аккуратный округлый)</option>
            </select>
          </label>
        </div>
        <div class="cz-grid-2">
          <label>Акцентный цвет сердечек и кнопок
            <input type="color" data-bind="theme.accentColor" value="${esc(t.accentColor || "#d96b83")}" />
          </label>
          <label class="cz-checkbox-row">
            <input type="checkbox" data-bind-bool="theme.hideEditButton" ${t.hideEditButton ? "checked" : ""} />
            <span>Режим получателя (скрыть кнопку «✎ Настроить»; вернуть: Ctrl+Shift+E или <code>?edit=1</code>)</span>
          </label>
        </div>
      </div>

      <div class="cz-section">
        <h4>Экран секретного кода</h4>
        <div class="cz-grid-2">
          <label>Секретный код (1–8 цифр)
            <input type="text" maxlength="8" data-bind="passcode" value="${esc(draft.passcode)}" />
          </label>
          <label>Бейдж даты
            <input type="text" data-bind="dateBadge" value="${esc(draft.dateBadge)}" />
          </label>
        </div>
        <label>Заголовок экрана кода
          <input type="text" data-bind="lockTitle" value="${esc(draft.lockTitle)}" />
        </label>
        <label>Подсказка под сердечками
          <input type="text" data-bind="lockHint" value="${esc(draft.lockHint)}" />
        </label>
        <div class="cz-grid-2">
          <label>Заголовок ошибки
            <input type="text" data-bind="wrongTitle" value="${esc(draft.wrongTitle)}" />
          </label>
          <label>Текст ошибки
            <input type="text" data-bind="wrongText" value="${esc(draft.wrongText)}" />
          </label>
          <label>Заголовок успеха
            <input type="text" data-bind="unlockTitle" value="${esc(draft.unlockTitle)}" />
          </label>
          <label>Текст успеха
            <input type="text" data-bind="unlockText" value="${esc(draft.unlockText)}" />
          </label>
        </div>
      </div>

      <div class="cz-section">
        <h4>Сюрприз-коробочка и главное меню</h4>
        <div class="cz-grid-2">
          <label>Кому (строка сверху)
            <input type="text" data-bind="forLabel" value="${esc(draft.forLabel)}" />
          </label>
          <label>От кого
            <input type="text" data-bind="fromLabel" value="${esc(draft.fromLabel)}" />
          </label>
        </div>
        <label>Заголовок над коробочкой
          <input type="text" data-bind="envelopeTitle" value="${esc(draft.envelopeTitle)}" />
        </label>
        <label>Подпись под коробочкой
          <input type="text" data-bind="envelopePrompt" value="${esc(draft.envelopePrompt)}" />
        </label>
        <label>Главный заголовок меню подарков
          <input type="text" data-bind="hubTitle" value="${esc(draft.hubTitle)}" />
        </label>
        <label>Подзаголовок меню подарков
          <textarea rows="2" data-bind="hubSubtitle">${esc(draft.hubSubtitle)}</textarea>
        </label>
        <div class="cz-grid-2">
          <label>Карточка 1 · Название
            <input type="text" data-bind="hubCards.photosTitle" value="${esc(hc.photosTitle)}" />
          </label>
          <label>Карточка 1 · Описание
            <input type="text" data-bind="hubCards.photosDesc" value="${esc(hc.photosDesc)}" />
          </label>
          <label>Карточка 2 · Название
            <input type="text" data-bind="hubCards.bouquetTitle" value="${esc(hc.bouquetTitle)}" />
          </label>
          <label>Карточка 2 · Описание
            <input type="text" data-bind="hubCards.bouquetDesc" value="${esc(hc.bouquetDesc)}" />
          </label>
          <label>Карточка 3 · Название
            <input type="text" data-bind="hubCards.mixtapeTitle" value="${esc(hc.mixtapeTitle)}" />
          </label>
          <label>Карточка 3 · Описание
            <input type="text" data-bind="hubCards.mixtapeDesc" value="${esc(hc.mixtapeDesc)}" />
          </label>
          <label>Карточка 4 · Название
            <input type="text" data-bind="hubCards.letterTitle" value="${esc(hc.letterTitle)}" />
          </label>
          <label>Карточка 4 · Описание
            <input type="text" data-bind="hubCards.letterDesc" value="${esc(hc.letterDesc)}" />
          </label>
        </div>
      </div>
    `;
  }

  function renderPhotosTab() {
    const scrapbookHtml = (draft.photos || [])
      .map(
        (p, i) => `
      <div class="cz-item-card">
        <img class="cz-thumb" src="${esc(p.src)}" alt="" />
        <div class="cz-item-fields">
          <div class="cz-row-actions">
            <label class="cz-upload-btn">Заменить фото
              <input type="file" accept="image/*" class="hidden" data-upload="scrapbook" data-index="${i}" />
            </label>
            <label class="cz-inline-radio">
              <input type="radio" name="tvHeroRadio" data-tv-hero="${i}" ${p.isTvHero ? "checked" : ""} />
              <span>Главное на Sony-ТВ</span>
            </label>
            <button type="button" class="cz-del-btn" data-remove="scrapbook" data-index="${i}">Удалить</button>
          </div>
          <input type="text" placeholder="Подпись под фото" data-arr="photos" data-index="${i}" data-field="caption" value="${esc(p.caption)}" />
          <div class="cz-grid-2">
            <input type="text" placeholder="Дата / место" data-arr="photos" data-index="${i}" data-field="date" value="${esc(p.date)}" />
            <input type="text" placeholder="Тег (♡, ★)" data-arr="photos" data-index="${i}" data-field="tag" value="${esc(p.tag)}" />
          </div>
        </div>
      </div>`
      )
      .join("");

    const renderBouquetList = (arrName, title) =>
      (draft[arrName] || [])
        .map(
          (n, i) => `
        <div class="cz-item-card">
          <img class="cz-thumb" src="${esc(n.sticker)}" alt="" />
          <div class="cz-item-fields">
            <div class="cz-row-actions">
              <span class="cz-mini-tag">${title} #${i + 1}</span>
              <label class="cz-upload-btn">Заменить стикер
                <input type="file" accept="image/*" class="hidden" data-upload="${arrName}" data-index="${i}" />
              </label>
              <button type="button" class="cz-del-btn" data-remove="${arrName}" data-index="${i}">Удалить</button>
            </div>
            <input type="text" placeholder="Заголовок карточки" data-arr="${arrName}" data-index="${i}" data-field="label" value="${esc(n.label)}" />
            <input type="text" placeholder="Текст признания" data-arr="${arrName}" data-index="${i}" data-field="detail" value="${esc(n.detail)}" />
          </div>
        </div>`
        )
        .join("");

    const drawerHtml = (draft.drawerPhotos || [])
      .map(
        (p, i) => `
      <div class="cz-item-card">
        <img class="cz-thumb" src="${esc(p.src)}" alt="" />
        <div class="cz-item-fields">
          <div class="cz-row-actions">
            <label class="cz-upload-btn">Заменить фото
              <input type="file" accept="image/*" class="hidden" data-upload="drawerPhotos" data-index="${i}" />
            </label>
          </div>
          <input type="text" placeholder="Подпись" data-arr="drawerPhotos" data-index="${i}" data-field="alt" value="${esc(p.alt)}" />
        </div>
      </div>`
      )
      .join("");

    const letterPhotosHtml = (draft.letterPhotos || [])
      .map(
        (p, i) => `
      <div class="cz-item-card">
        <img class="cz-thumb" src="${esc(p.src)}" alt="" />
        <div class="cz-item-fields">
          <div class="cz-row-actions">
            <label class="cz-upload-btn">Заменить фото
              <input type="file" accept="image/*" class="hidden" data-upload="letterPhotos" data-index="${i}" />
            </label>
          </div>
          <input type="text" placeholder="Подпись" data-arr="letterPhotos" data-index="${i}" data-field="alt" value="${esc(p.alt)}" />
        </div>
      </div>`
      )
      .join("");

    return `
      <div class="cz-section">
        <div class="cz-section-head">
          <h4>01 · Наши моменты (Скрапбук)</h4>
          <button type="button" class="pill-btn secondary-btn cz-small-btn" data-add="scrapbook">+ Добавить фото</button>
        </div>
        <div class="cz-grid-2">
          <label>Заголовок страницы
            <input type="text" data-bind="photosTitle" value="${esc(draft.photosTitle)}" />
          </label>
          <label>Подзаголовок
            <input type="text" data-bind="photosSubtitle" value="${esc(draft.photosSubtitle)}" />
          </label>
        </div>
        <div class="cz-list">${scrapbookHtml}</div>
      </div>

      <div class="cz-section">
        <div class="cz-section-head">
          <h4>02 · Букет и карточки признаний</h4>
          <div class="cz-row-actions">
            <button type="button" class="pill-btn secondary-btn cz-small-btn" data-add="bouquetLeftNotes">+ Слева</button>
            <button type="button" class="pill-btn secondary-btn cz-small-btn" data-add="bouquetRightNotes">+ Справа</button>
          </div>
        </div>
        <div class="cz-grid-2">
          <label>Заголовок букета
            <input type="text" data-bind="bouquetTitle" value="${esc(draft.bouquetTitle)}" />
          </label>
          <label>Подзаголовок букета
            <input type="text" data-bind="bouquetSubtitle" value="${esc(draft.bouquetSubtitle)}" />
          </label>
        </div>
        <div class="cz-list">
          ${renderBouquetList("bouquetLeftNotes", "Слева")}
          ${renderBouquetList("bouquetRightNotes", "Справа")}
        </div>
      </div>

      <div class="cz-section">
        <h4>03 · Фото в ящичке кассеты</h4>
        <label>Цитата под фото
          <input type="text" data-bind="drawerQuote" value="${esc(draft.drawerQuote)}" />
        </label>
        <div class="cz-list">${drawerHtml}</div>
      </div>

      <div class="cz-section">
        <h4>04 · Фотолента на письме</h4>
        <div class="cz-list">${letterPhotosHtml}</div>
      </div>
    `;
  }

  function renderMixtapeTab() {
    const tracksHtml = (draft.tracks || [])
      .map(
        (t, i) => `
      <div class="cz-item-card cz-track-card">
        <div class="cz-item-fields">
          <div class="cz-row-actions">
            <span class="cz-mini-tag">Трек 0${i + 1}</span>
            <label class="cz-upload-btn">Загрузить MP3 / WAV
              <input type="file" accept="audio/*" class="hidden" data-upload-audio="${i}" />
            </label>
            ${t.audioUrl ? `<button type="button" class="cz-del-btn" data-clear-audio="${i}">Убрать аудио</button>` : ""}
            <button type="button" class="cz-del-btn" data-remove="tracks" data-index="${i}">Удалить</button>
          </div>
          <div class="cz-grid-2">
            <input type="text" placeholder="Название трека" data-arr="tracks" data-index="${i}" data-field="title" value="${esc(t.title)}" />
            <input type="text" placeholder="Подпись (Сторона А...)" data-arr="tracks" data-index="${i}" data-field="artist" value="${esc(t.artist)}" />
          </div>
          <div class="cz-grid-2">
            <select data-arr="tracks" data-index="${i}" data-field="preset">
              <option value="lofi" ${t.preset === "lofi" ? "selected" : ""}>Встроенный синтез: Тёплое пианино</option>
              <option value="musicbox" ${t.preset === "musicbox" ? "selected" : ""}>Встроенный синтез: Музыкальная шкатулка</option>
              <option value="acoustic" ${t.preset === "acoustic" ? "selected" : ""}>Встроенный синтез: Ночная акустика</option>
            </select>
            <input type="text" placeholder="Или ссылка на .mp3 (если загружен файл — стоит Data URL)" data-arr="tracks" data-index="${i}" data-field="audioUrl" value="${esc(t.audioUrl && t.audioUrl.startsWith("data:") ? "[Загруженный аудиофайл]" : t.audioUrl || "")}" ${t.audioUrl && t.audioUrl.startsWith("data:") ? "readonly" : ""} />
          </div>
        </div>
      </div>`
      )
      .join("");

    return `
      <div class="cz-section">
        <h4>Кассета и записка</h4>
        <div class="cz-grid-2">
          <label>Заголовок страницы кассеты
            <input type="text" data-bind="mixtapeTitle" value="${esc(draft.mixtapeTitle)}" />
          </label>
          <label>Заголовок записки (Liner Note)
            <input type="text" data-bind="linerNoteHeading" value="${esc(draft.linerNoteHeading)}" />
          </label>
        </div>
        <label>Текст записки к кассете
          <textarea rows="4" data-bind="linerNoteText">${esc(draft.linerNoteText)}</textarea>
        </label>
        <div class="cz-grid-2">
          <label>Подпись в записке
            <input type="text" data-bind="linerNoteSign" value="${esc(draft.linerNoteSign)}" />
          </label>
          <label>Заголовок выдвижного ящичка
            <input type="text" data-bind="secretDrawerTitle" value="${esc(draft.secretDrawerTitle)}" />
          </label>
          <label>Название мини-мелодии
            <input type="text" data-bind="voiceNoteTitle" value="${esc(draft.voiceNoteTitle)}" />
          </label>
          <label>Подпись мини-мелодии
            <input type="text" data-bind="voiceNoteCaption" value="${esc(draft.voiceNoteCaption)}" />
          </label>
        </div>
      </div>

      <div class="cz-section">
        <div class="cz-section-head">
          <h4>Треки на кассете</h4>
          <button type="button" class="pill-btn secondary-btn cz-small-btn" data-add="tracks">+ Добавить трек</button>
        </div>
        <div class="cz-list">${tracksHtml}</div>
      </div>
    `;
  }

  function renderLetterTab() {
    const letterText = (draft.letterParagraphs || []).join("\n\n");
    return `
      <div class="cz-section">
        <h4>Текст письма</h4>
        <div class="cz-grid-2">
          <label>Заголовок экрана письма
            <input type="text" data-bind="letterPageTitle" value="${esc(draft.letterPageTitle)}" />
          </label>
          <label>Подпись под закрытым конвертом
            <input type="text" data-bind="letterPrompt" value="${esc(draft.letterPrompt)}" />
          </label>
        </div>
        <label>Обращение (первая строка)
          <input type="text" data-bind="letterGreeting" value="${esc(draft.letterGreeting)}" />
        </label>
        <label>Абзацы письма (разделяйте пустой строкой)
          <textarea rows="6" data-bind-paragraphs="letterParagraphs">${esc(letterText)}</textarea>
        </label>
        <div class="cz-grid-2">
          <label>Заключительная подпись
            <input type="text" data-bind="letterClosing" value="${esc(draft.letterClosing)}" />
          </label>
          <label>Текст кнопки обнимашек
            <input type="text" data-bind="kissButtonText" value="${esc(draft.kissButtonText)}" />
          </label>
        </div>
      </div>

      <div class="cz-section">
        <h4>Экспорт, перенос и публикация</h4>
        <p class="customizer-tip">Чтобы выложить персонализированную открытку в интернет (GitHub Pages / Netlify) или отправить архивом, скачайте готовый <code>config.js</code> и замените им файл в папке проекта.</p>
        <div class="cz-export-row">
          <button type="button" id="cz-download-configjs" class="pill-btn secondary-btn">⬇ Скачать config.js</button>
          <button type="button" id="cz-export-json" class="pill-btn secondary-btn">⬇ Экспорт JSON</button>
          <label class="pill-btn secondary-btn cz-file-pill">⬆ Импорт JSON
            <input type="file" id="cz-import-json" accept="application/json,.json" class="hidden" />
          </label>
        </div>
      </div>
    `;
  }

  function renderBody() {
    const body = $("cz-tab-body");
    if (!body) return;
    if (activeTab === "general") body.innerHTML = renderGeneralTab();
    else if (activeTab === "photos") body.innerHTML = renderPhotosTab();
    else if (activeTab === "mixtape") body.innerHTML = renderMixtapeTab();
    else body.innerHTML = renderLetterTab();

    document.querySelectorAll(".cz-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === activeTab);
    });
  }

  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function bindEvents() {
    const modal = $("customizer-modal");
    const body = $("cz-tab-body");

    modal.addEventListener("click", async (e) => {
      const tabBtn = e.target.closest(".cz-tab-btn");
      if (tabBtn) {
        activeTab = tabBtn.dataset.tab;
        renderBody();
        return;
      }

      const addBtn = e.target.closest("[data-add]");
      if (addBtn) {
        const what = addBtn.dataset.add;
        if (what === "scrapbook") {
          draft.photos.push({
            id: Date.now(),
            src: "assets/photo-1.jpg",
            caption: "Новый тёплый момент ♡",
            date: "Наш день",
            tag: "♡",
            objectPosition: "center"
          });
        } else if (what === "bouquetLeftNotes" || what === "bouquetRightNotes") {
          draft[what].push({
            label: "Скучаю по тебе",
            detail: "Напиши здесь тёплое признание ♡",
            sticker: "assets/photo-5.jpg"
          });
        } else if (what === "tracks") {
          draft.tracks.push({
            id: "track-" + Date.now(),
            title: "Новый трек",
            artist: "Сторона Б · Настроение",
            durationSec: 90,
            preset: "lofi",
            audioUrl: ""
          });
        }
        renderBody();
        return;
      }

      const rmBtn = e.target.closest("[data-remove]");
      if (rmBtn) {
        const arr = rmBtn.dataset.remove === "scrapbook" ? "photos" : rmBtn.dataset.remove;
        const idx = Number(rmBtn.dataset.index);
        if (Array.isArray(draft[arr]) && draft[arr].length > 1) {
          draft[arr].splice(idx, 1);
          renderBody();
        }
        return;
      }

      const clearAudioBtn = e.target.closest("[data-clear-audio]");
      if (clearAudioBtn) {
        const idx = Number(clearAudioBtn.dataset.clearAudio);
        if (draft.tracks[idx]) {
          draft.tracks[idx].audioUrl = "";
          renderBody();
        }
        return;
      }

      if (e.target.id === "cz-download-configjs") {
        const code = `window.DEFAULT_CARD_CONFIG = ${JSON.stringify(draft, null, 2)};\n`;
        downloadFile("config.js", code, "application/javascript;charset=utf-8");
        return;
      }

      if (e.target.id === "cz-export-json") {
        downloadFile("postcard-config.json", JSON.stringify(draft, null, 2), "application/json;charset=utf-8");
        return;
      }
    });

    body.addEventListener("input", (e) => {
      const el = e.target;
      if (el.dataset.bind) {
        let val = el.value;
        if (el.dataset.bind === "passcode") {
          val = val.replace(/\D/g, "") || "020525";
        }
        setByPath(draft, el.dataset.bind, val);
      } else if (el.dataset.bindParagraphs) {
        draft.letterParagraphs = el.value
          .split(/\n\s*\n/)
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (el.dataset.arr) {
        const idx = Number(el.dataset.index);
        const field = el.dataset.field;
        if (draft[el.dataset.arr]?.[idx]) {
          draft[el.dataset.arr][idx][field] = el.value;
        }
      }
    });

    body.addEventListener("change", async (e) => {
      const el = e.target;

      if (el.dataset.bindBool) {
        setByPath(draft, el.dataset.bindBool, el.checked);
        return;
      }

      if (el.dataset.tvHero !== undefined) {
        const idx = Number(el.dataset.tvHero);
        draft.photos.forEach((p, i) => {
          p.isTvHero = i === idx;
        });
        return;
      }

      if (el.dataset.upload) {
        const file = el.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await window.postcardStorage.compressImageFile(file);
          const idx = Number(el.dataset.index);
          if (el.dataset.upload === "scrapbook" && draft.photos[idx]) {
            draft.photos[idx].src = dataUrl;
          } else if (
            (el.dataset.upload === "bouquetLeftNotes" || el.dataset.upload === "bouquetRightNotes") &&
            draft[el.dataset.upload]?.[idx]
          ) {
            draft[el.dataset.upload][idx].sticker = dataUrl;
          } else if (draft[el.dataset.upload]?.[idx]) {
            draft[el.dataset.upload][idx].src = dataUrl;
          }
          renderBody();
        } catch (err) {
          alert(err.message || "Не удалось загрузить фото");
        }
        return;
      }

      if (el.dataset.uploadAudio !== undefined) {
        const file = el.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await window.postcardStorage.readAudioFile(file);
          const idx = Number(el.dataset.uploadAudio);
          if (draft.tracks[idx]) {
            draft.tracks[idx].audioUrl = dataUrl;
            if (!draft.tracks[idx].title || draft.tracks[idx].title === "Новый трек") {
              draft.tracks[idx].title = file.name.replace(/\.[^.]+$/, "");
            }
          }
          renderBody();
        } catch (err) {
          alert(err.message || "Не удалось загрузить аудио");
        }
        return;
      }

      if (el.id === "cz-import-json") {
        const file = el.files?.[0];
        if (!file) return;
        const txt = await file.text();
        try {
          const parsed = JSON.parse(txt);
          draft = { ...structuredClone(window.DEFAULT_CARD_CONFIG), ...parsed };
          renderBody();
        } catch (_) {
          alert("Некорректный JSON-файл");
        }
      }
    });

    $("cz-save-btn").addEventListener("click", async () => {
      if (typeof onApplyCallback === "function") {
        await onApplyCallback(structuredClone(draft));
      }
      modal.classList.add("hidden");
    });

    $("reset-config-btn").addEventListener("click", async () => {
      if (typeof onResetCallback === "function") {
        await onResetCallback();
      }
      modal.classList.add("hidden");
    });
  }

  function initCustomizer({ onApply, onReset }) {
    onApplyCallback = onApply;
    onResetCallback = onReset;
    bindEvents();
  }

  function openCustomizerModal(currentConfig) {
    draft = structuredClone(currentConfig);
    activeTab = "general";
    renderBody();
    $("customizer-modal").classList.remove("hidden");
  }

  window.postcardCustomizer = {
    initCustomizer,
    openCustomizerModal
  };
})();
