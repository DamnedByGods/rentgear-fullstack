https://github.com/DamnedByGods/rentgear-fullstack.git
# RentGear — Fullstack веб-сервис аренды фото- и видеотехники

Адаптивное веб-приложение с асинхронной Fullstack-интеграцией клиентского интерфейса (HTML5, CSS3, Fetch API) и серверного REST API (Python FastAPI + SQLite).

## Публичный деплой (Хостинг)
- **Клиентская часть (GitHub Pages / Vercel / Netlify):** `https://<ваш-логин>.github.io/rentgear-fullstack/` *(замените на вашу ссылку после публикации репозитория)*
- **Локальный Fullstack-запуск (Frontend + API + Swagger):** `http://127.0.0.1:8000/` и `http://127.0.0.1:8000/docs`

---

## Структура репозитория
```text
RentGear_Lab4/
├── index.html              # Семантическая HTML5-вёрстка главной страницы и модальных окон
├── css/
│   └── style.css           # Адаптивные стили CSS3 (Grid, Flexbox, @media), спиннеры и Toast-уведомления
├── js/
│   └── main.js             # Асинхронная логика Fetch API (async/await), try...catch, рендеринг карточек
├── images/                 # Векторные иллюстрации оборудования (SVG)
├── backend/
│   ├── main.py             # FastAPI REST API сервер + CORSMiddleware
│   ├── database.py         # Схема реляционной БД SQLite (equipment, bookings) и начальные данные
│   ├── .env                # Переменные окружения (DATABASE_URL, ALLOWED_ORIGINS, API_SECRET_KEY)
│   ├── .env.example        # Шаблон переменных окружения
│   └── requirements.txt    # Зависимости Python
└── README.md               # Документация проекта
```

---

## Реализованные REST API эндпоинты

| HTTP-метод | Эндпоинт | Описание операции | Код ответа |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/equipment` | Получение списка всей техники (поддержка `?category=` и `?q=`) | `200 OK` |
| `GET` | `/api/equipment/{id}` | Получение детальной информации о технике по ID | `200 OK` / `404` |
| `POST` | `/api/equipment` | Добавление новой позиции техники в БД SQLite | `201 Created` |
| `DELETE` | `/api/equipment/{id}` | Удаление позиции техники из БД по ID | `200 OK` / `404` |
| `GET` | `/api/bookings` | Получение списка всех заявок клиентов | `200 OK` |
| `POST` | `/api/bookings` | Создание новой заявки на бронирование | `201 Created` |
| `DELETE` | `/api/bookings/{id}` | Удаление заявки по ID | `200 OK` / `404` |

---

## Обработка сетевых состояний на клиенте
1. **Индикатор загрузки (`Loader / Spinner`):** при выполнении `GET`-запроса отображается спиннер каталога, а при отправке `POST`-форм блокируется кнопка и запускается встроенный индикатор процесса.
2. **Обработка ошибок сети (`try...catch` + `AbortController`):** при недоступности сервера или таймауте интерфейс не зависает — отображается баннер с кнопкой «Повторить запрос» и всплывающее уведомление (`Toast`).
3. **Динамическое обновление UI:** после успешных `POST` и `DELETE` запросов каталог перерисовывается без перезагрузки страницы (`SPA-поведение`).

---

## Локальный запуск бэкенда
```bash
cd backend
pip install -r requirements.txt --only-binary=:all:
uvicorn main:app --reload
```
