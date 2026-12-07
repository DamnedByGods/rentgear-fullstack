import os
from typing import Optional
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from dotenv import load_dotenv

from database import get_connection, init_db

load_dotenv()

APP_TITLE = os.getenv("APP_TITLE", "RentGear REST API")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")

app = FastAPI(
    title=APP_TITLE,
    description="REST API для сервиса аренды фото- и видеотехники RentGear (Лабораторная работа №3)",
    version="1.0.0",
)

# Настройка CORS-политики для работы с клиентскими запросами
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in ALLOWED_ORIGINS],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic-схемы валидации входящих данных
class EquipmentCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=120, example="Sony FX30 Cinema")
    category: str = Field(..., pattern="^(camera|drone|sound)$", example="camera")
    price_per_day: int = Field(..., gt=0, example=10000)
    description: str = Field(..., min_length=5, example="Кинокамера Super 35 с записью 4K 120fps")
    specs: str = Field(
        default="Матрица: APS-C / Super 35|Видео: 4K 120p 10-bit|Комплект: 2 АКБ, зарядное устройство",
        example="Матрица: 26 МП|Видео: 4K 120fps",
    )
    image_url: str = Field(default="images/camera_sony.svg", example="images/camera_sony.svg")


class BookingCreate(BaseModel):
    equipment_id: Optional[int] = Field(default=None, example=1)
    client_name: str = Field(..., min_length=2, max_length=80, example="Арман Касымов")
    client_contact: str = Field(..., min_length=5, max_length=80, example="+7 705 555-44-33")


@app.on_event("startup")
def on_startup():
    init_db()


# =========================================================
# REST API эндпоинты для каталога техники (/api/equipment)
# =========================================================

# 1. GET — Получение списка всех записей (с опциональной фильтрацией)
@app.get("/api/equipment", tags=["Equipment"])
def get_all_equipment(
    category: Optional[str] = Query(None, description="Фильтр по категории: camera, drone, sound"),
    q: Optional[str] = Query(None, description="Поисковый запрос по названию и описанию"),
):
    conn = get_connection()
    cur = conn.cursor()

    sql = "SELECT * FROM equipment WHERE 1=1"
    params = []

    if category and category != "all":
        sql += " AND category = ?"
        params.append(category)

    if q and q.strip():
        sql += " AND (LOWER(title) LIKE ? OR LOWER(description) LIKE ?)"
        like_term = f"%{q.strip().lower()}%"
        params.extend([like_term, like_term])

    sql += " ORDER BY id ASC;"
    cur.execute(sql, params)
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows


# 2. GET — Получение отдельной записи по ID
@app.get("/api/equipment/{item_id}", tags=["Equipment"])
def get_equipment_by_id(item_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM equipment WHERE id = ?;", (item_id,))
    row = cur.fetchone()
    conn.close()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Техника с ID={item_id} не найдена",
        )
    return dict(row)


# 3. POST — Создание новой записи в каталоге
@app.post("/api/equipment", status_code=status.HTTP_201_CREATED, tags=["Equipment"])
def create_equipment(payload: EquipmentCreate):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO equipment (title, category, price_per_day, description, specs, image_url, is_available)
        VALUES (?, ?, ?, ?, ?, ?, 1);
        """,
        (
            payload.title.strip(),
            payload.category,
            payload.price_per_day,
            payload.description.strip(),
            payload.specs.strip(),
            payload.image_url.strip(),
        ),
    )
    new_id = cur.lastrowid
    conn.commit()

    cur.execute("SELECT * FROM equipment WHERE id = ?;", (new_id,))
    created_item = dict(cur.fetchone())
    conn.close()
    return created_item


# 4. DELETE — Удаление записи по ID
@app.delete("/api/equipment/{item_id}", tags=["Equipment"])
def delete_equipment(item_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT id, title FROM equipment WHERE id = ?;", (item_id,))
    existing = cur.fetchone()

    if not existing:
        conn.close()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Невозможно удалить: техника с ID={item_id} не найдена",
        )

    cur.execute("DELETE FROM equipment WHERE id = ?;", (item_id,))
    conn.commit()
    conn.close()
    return {"message": f"Запись «{existing['title']}» (ID={item_id}) успешно удалена", "deleted_id": item_id}


# =========================================================
# REST API эндпоинты для заявок на бронирование (/api/bookings)
# =========================================================

@app.get("/api/bookings", tags=["Bookings"])
def get_all_bookings():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        SELECT b.id, b.equipment_id, e.title AS equipment_title,
               b.client_name, b.client_contact, b.status, b.created_at
        FROM bookings b
        LEFT JOIN equipment e ON b.equipment_id = e.id
        ORDER BY b.id DESC;
        """
    )
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows


@app.post("/api/bookings", status_code=status.HTTP_201_CREATED, tags=["Bookings"])
def create_booking(payload: BookingCreate):
    conn = get_connection()
    cur = conn.cursor()

    if payload.equipment_id is not None:
        cur.execute("SELECT id FROM equipment WHERE id = ?;", (payload.equipment_id,))
        if not cur.fetchone():
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Позиция техники с ID={payload.equipment_id} не найдена",
            )

    cur.execute(
        """
        INSERT INTO bookings (equipment_id, client_name, client_contact, status)
        VALUES (?, ?, ?, 'new');
        """,
        (payload.equipment_id, payload.client_name.strip(), payload.client_contact.strip()),
    )
    booking_id = cur.lastrowid
    conn.commit()

    cur.execute("SELECT * FROM bookings WHERE id = ?;", (booking_id,))
    created_booking = dict(cur.fetchone())
    conn.close()
    return created_booking


@app.delete("/api/bookings/{booking_id}", tags=["Bookings"])
def delete_booking(booking_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT id FROM bookings WHERE id = ?;", (booking_id,))
    if not cur.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail=f"Заявка с ID={booking_id} не найдена")

    cur.execute("DELETE FROM bookings WHERE id = ?;", (booking_id,))
    conn.commit()
    conn.close()
    return {"message": f"Заявка ID={booking_id} удалена", "deleted_id": booking_id}


# Раздача фронтенда (опционально по http://127.0.0.1:8000/)
frontend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if os.path.isdir(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")
