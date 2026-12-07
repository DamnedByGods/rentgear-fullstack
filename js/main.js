document.addEventListener('DOMContentLoaded', () => {
  const DEFAULT_API = window.location.protocol.startsWith('http') && window.location.port === '8000'
    ? '/api'
    : 'http://127.0.0.1:8000/api';

  let API_BASE = localStorage.getItem('rentgear_api_base') || DEFAULT_API;

  const cardsGrid = document.getElementById('cardsGrid');
  const catalogLoader = document.getElementById('catalogLoader');
  const networkAlert = document.getElementById('networkAlert');
  const networkAlertMsg = document.getElementById('networkAlertMsg');
  const emptyState = document.getElementById('emptyState');
  const apiStatusBadge = document.getElementById('apiStatusBadge');
  const toastContainer = document.getElementById('toastContainer');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const apiBaseInput = document.getElementById('apiBaseInput');

  apiBaseInput.value = API_BASE;

  let activeCategory = 'all';
  let selectedEquipmentId = null;
  let selectedItemName = '';

  /* =========================================================
     1. Система всплывающих уведомлений (Toast Notifications)
     ========================================================= */
  function showToast(title, message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <div class="toast__body">
        <span class="toast__title">${title}</span>
        <span class="toast__msg">${message}</span>
      </div>
      <button type="button" class="toast__close" aria-label="Закрыть уведомление">✕</button>
    `;

    const closeToast = () => {
      if (toast.parentNode) {
        toast.remove();
      }
    };

    toast.querySelector('.toast__close').addEventListener('click', closeToast);
    toastContainer.appendChild(toast);
    setTimeout(closeToast, 4500);
  }

  /* =========================================================
     2. Управление индикаторами загрузки (Loader / Button Spinner)
     ========================================================= */
  function setCatalogLoading(isLoading) {
    catalogLoader.hidden = !isLoading;
    if (isLoading) {
      networkAlert.hidden = true;
      emptyState.hidden = true;
    }
  }

  function setButtonLoading(button, isLoading, defaultText) {
    const spinner = button.querySelector('.btn__spinner');
    const label = button.querySelector('.btn__label');
    button.disabled = isLoading;
    if (spinner) spinner.hidden = !isLoading;
    if (label) label.textContent = isLoading ? 'Выполняется запрос...' : defaultText;
  }

  /* =========================================================
     3. Асинхронная загрузка каталога (GET /api/equipment)
     ========================================================= */
  async function loadEquipment() {
    setCatalogLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeCategory && activeCategory !== 'all') {
        params.append('category', activeCategory);
      }
      const query = searchInput.value.trim();
      if (query) {
        params.append('q', query);
      }

      const url = `${API_BASE}/equipment${params.toString() ? '?' + params.toString() : ''}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Сервер вернул статус HTTP ${response.status}`);
      }

      const items = await response.json();
      apiStatusBadge.textContent = `● REST API подключен (${items.length} поз. в БД)`;
      apiStatusBadge.classList.remove('api-pill--error');
      networkAlert.hidden = true;
      renderCards(items);
    } catch (error) {
      console.error('Ошибка сетевого запроса GET /api/equipment:', error);
      apiStatusBadge.textContent = '● Нет связи с сервером REST API';
      apiStatusBadge.classList.add('api-pill--error');

      cardsGrid.innerHTML = '';
      networkAlert.hidden = false;
      networkAlertMsg.textContent =
        error.name === 'AbortError'
          ? 'Превышено время ожидания ответа от сервера (таймаут 6 сек).'
          : `Ошибка соединения с ${API_BASE}: ${error.message}. Убедитесь, что сервер запущен.`;

      showToast(
        'Ошибка сети при загрузке данных',
        'Сервер REST API не отвечает. Проверьте подключение или укажите URL бэкенда.',
        'error'
      );
    } finally {
      setCatalogLoading(false);
    }
  }

  function renderCards(items) {
    cardsGrid.innerHTML = '';
    if (!items.length) {
      emptyState.hidden = false;
      return;
    }
    emptyState.hidden = true;

    items.forEach((item) => {
      const article = document.createElement('article');
      article.className = 'card';
      article.innerHTML = `
        <div class="card__media">
          <span class="card__id-badge">ID #${item.id}</span>
          <img src="${item.image_url}" alt="${item.title}" loading="lazy">
        </div>
        <div class="card__body">
          <h3 class="card__title">${item.title}</h3>
          <p class="card__desc">${item.description}</p>
        </div>
        <div class="card__footer">
          <span class="card__price">${Number(item.price_per_day).toLocaleString('ru-RU')} ₸ <small>/ сут</small></span>
          <div class="card__actions">
            <button type="button" class="btn btn--outline btn--sm" data-view-id="${item.id}">
              Подробнее
            </button>
            <button type="button" class="btn btn--danger btn--sm" data-delete-id="${item.id}">
              Удалить
            </button>
          </div>
        </div>
      `;
      cardsGrid.appendChild(article);
    });
  }

  /* =========================================================
     4. Делегирование событий карточек (GET по ID и DELETE)
     ========================================================= */
  const detailModal = document.getElementById('detailModal');
  const detailModalId = document.getElementById('detailModalId');
  const detailTitle = document.getElementById('detailModalTitle');
  const detailPrice = document.getElementById('detailModalPrice');
  const detailSpecs = document.getElementById('detailModalSpecs');
  const successModal = document.getElementById('successModal');
  const successTitle = document.getElementById('successModalTitle');
  const successText = document.getElementById('successModalText');

  cardsGrid.addEventListener('click', async (e) => {
    const viewBtn = e.target.closest('[data-view-id]');
    const deleteBtn = e.target.closest('[data-delete-id]');

    if (viewBtn) {
      const id = viewBtn.dataset.viewId;
      viewBtn.disabled = true;
      try {
        const res = await fetch(`${API_BASE}/equipment/${id}`);
        if (!res.ok) throw new Error(`Запись ID #${id} не найдена (${res.status})`);
        const item = await res.json();

        selectedEquipmentId = item.id;
        selectedItemName = item.title;
        detailModalId.textContent = `● ID #${item.id} • В наличии`;
        detailTitle.textContent = item.title;
        detailPrice.textContent = `${Number(item.price_per_day).toLocaleString('ru-RU')} ₸ / сутки`;

        const specsList = (item.specs || '').split('|');
        detailSpecs.innerHTML = specsList.map((s) => `<li>• ${s}</li>`).join('');
        detailModal.hidden = false;
        document.body.style.overflow = 'hidden';
      } catch (err) {
        showToast('Ошибка получения карточки', err.message, 'error');
      } finally {
        viewBtn.disabled = false;
      }
    }

    if (deleteBtn) {
      const id = deleteBtn.dataset.deleteId;
      if (!confirm(`Удалить запись ID #${id} из базы данных?`)) return;

      deleteBtn.disabled = true;
      try {
        const res = await fetch(`${API_BASE}/equipment/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || `Ошибка удаления (${res.status})`);

        showToast('Запись удалена', data.message, 'success');
        await loadEquipment();
      } catch (err) {
        showToast('Не удалось удалить запись', err.message, 'error');
        deleteBtn.disabled = false;
      }
    }
  });

  /* =========================================================
     5. Добавление новой позиции (POST /api/equipment)
     ========================================================= */
  const addEquipmentForm = document.getElementById('addEquipmentForm');
  const addEqSubmitBtn = document.getElementById('addEqSubmitBtn');

  addEquipmentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('eqTitle').value.trim();
    const category = document.getElementById('eqCategory').value;
    const price_per_day = Number(document.getElementById('eqPrice').value);
    const description = document.getElementById('eqDesc').value.trim();

    if (title.length < 2 || !price_per_day || description.length < 5) {
      showToast('Проверьте поля формы', 'Укажите название, цену и описание (минимум 5 символов).', 'warning');
      return;
    }

    const imageMap = {
      camera: 'images/camera_sony.svg',
      drone: 'images/drone_dji.svg',
      sound: 'images/mic_rode.svg',
    };

    setButtonLoading(addEqSubmitBtn, true, 'Сохранить в БД (POST)');
    try {
      const res = await fetch(`${API_BASE}/equipment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category,
          price_per_day,
          description,
          image_url: imageMap[category] || 'images/camera_sony.svg',
        }),
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.detail || `Ошибка сервера (${res.status})`);

      addEquipmentForm.reset();
      showToast('Позиция добавлена (201 Created)', `«${created.title}» сохранена под ID #${created.id}.`, 'success');
      await loadEquipment();
    } catch (err) {
      showToast('Ошибка сохранения на сервере', err.message, 'error');
    } finally {
      setButtonLoading(addEqSubmitBtn, false, 'Сохранить в БД (POST)');
    }
  });

  /* =========================================================
     6. Отправка заявки на бронирование (POST /api/bookings)
     ========================================================= */
  const orderForm = document.getElementById('orderForm');
  const orderSubmitBtn = document.getElementById('orderSubmitBtn');
  const userNameInput = document.getElementById('userName');
  const userContactInput = document.getElementById('userContact');
  const nameError = document.getElementById('nameError');
  const contactError = document.getElementById('contactError');

  orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const client_name = userNameInput.value.trim();
    const client_contact = userContactInput.value.trim();
    const phoneRegex = /^[\+]?[0-9\s\-\(\)]{10,18}$/;
    const telegramRegex = /^@[a-zA-Z0-9_]{4,32}$/;

    let valid = true;
    if (client_name.length < 2) {
      userNameInput.classList.add('is-invalid');
      nameError.textContent = 'Введите имя (минимум 2 символа).';
      valid = false;
    } else {
      userNameInput.classList.remove('is-invalid');
      nameError.textContent = '';
    }

    if (!phoneRegex.test(client_contact) && !telegramRegex.test(client_contact)) {
      userContactInput.classList.add('is-invalid');
      contactError.textContent = 'Укажите корректный телефон (+7 777 123-45-67) или @username.';
      valid = false;
    } else {
      userContactInput.classList.remove('is-invalid');
      contactError.textContent = '';
    }

    if (!valid) return;

    setButtonLoading(orderSubmitBtn, true, 'Отправить заявку');
    try {
      const res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          equipment_id: selectedEquipmentId,
          client_name,
          client_contact,
        }),
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.detail || `Ошибка сервера (${res.status})`);

      const itemNote = selectedItemName ? ` по позиции «${selectedItemName}»` : '';
      successTitle.textContent = `Заявка #${created.id} принята!`;
      successText.textContent = `${client_name}, ваша заявка${itemNote} сохранена в базе данных.`;

      orderForm.reset();
      selectedEquipmentId = null;
      selectedItemName = '';
      successModal.hidden = false;
      showToast('Заявка отправлена', `Бронирование #${created.id} зарегистрировано.`, 'success');
    } catch (err) {
      showToast('Ошибка отправки заявки', err.message, 'error');
    } finally {
      setButtonLoading(orderSubmitBtn, false, 'Отправить заявку');
    }
  });

  /* =========================================================
     7. Фильтры, поиск, смена URL API, бургер-меню и модалки
     ========================================================= */
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeCategory = btn.dataset.filter;
      loadEquipment();
    });
  });

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadEquipment();
    document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
  });

  searchInput.addEventListener('input', loadEquipment);

  document.getElementById('retryApiBtn').addEventListener('click', loadEquipment);
  document.getElementById('alertRetryBtn').addEventListener('click', loadEquipment);

  document.getElementById('apiUrlForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const newUrl = apiBaseInput.value.trim().replace(/\/+$/, '');
    if (!newUrl) return;
    API_BASE = newUrl;
    localStorage.setItem('rentgear_api_base', API_BASE);
    showToast('Адрес API обновлён', `Используется эндпоинт: ${API_BASE}`, 'success');
    loadEquipment();
  });

  const burgerBtn = document.getElementById('burgerBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');

  function closeDrawer() {
    mobileDrawer.classList.remove('is-open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    burgerBtn.setAttribute('aria-expanded', 'false');
    drawerBackdrop.hidden = true;
    document.body.style.overflow = '';
  }

  burgerBtn.addEventListener('click', () => {
    mobileDrawer.classList.add('is-open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    burgerBtn.setAttribute('aria-expanded', 'true');
    drawerBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  });

  closeDrawerBtn.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  function closeAllModals() {
    detailModal.hidden = true;
    successModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.getElementById('bookFromDetailBtn').addEventListener('click', () => {
    closeAllModals();
    document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
    document.getElementById('userName').focus();
  });

  document.querySelectorAll('[data-open-booking]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeDrawer();
      document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
      document.getElementById('userName').focus();
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  // Первичная загрузка данных при открытии страницы
  loadEquipment();
});
