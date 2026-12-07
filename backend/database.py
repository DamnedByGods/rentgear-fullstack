import os
import sqlite3
from dotenv import load_dotenv

load_dotenv()

DB_URL = os.getenv("DATABASE_URL", "sqlite:///./rentgear.db")
DB_PATH = DB_URL.replace("sqlite:///", "")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    # Таблица 1: Каталог техники (equipment)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS equipment (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            price_per_day INTEGER NOT NULL CHECK(price_per_day > 0),
            description TEXT NOT NULL,
            specs TEXT NOT NULL,
            image_url TEXT NOT NULL,
            is_available INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)

    # Таблица 2: Заявки на бронирование (bookings) со связью FOREIGN KEY -> equipment(id)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            equipment_id INTEGER NULL,
            client_name TEXT NOT NULL,
            client_contact TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE SET NULL
        );
    """)

    # Начальное заполнение базы данных (8 записей техники)
    cur.execute("SELECT COUNT(*) FROM equipment;")
    count = cur.fetchone()[0]

    if count == 0:
        seed_equipment = [
            (
                "Sony Alpha A7 IV",
                "camera",
                12000,
                "Полнокадровая беззеркальная камера, 33 МП, запись 4K 60fps, без залога",
                "Матрица: 33 МП Full-Frame Exmor R|Видео: 4K 60p 10-bit 4:2:2|Комплект: 2 АКБ, зарядное устройство, карта 128 ГБ",
                "images/camera_sony.svg",
                1,
            ),
            (
                "DJI Mavic 3 Pro",
                "drone",
                18000,
                "Квадрокоптер с камерой Hasselblad 4/3 CMOS, до 43 минут полёта",
                "Камера: 4/3 CMOS Hasselblad 20 МП|Время полёта: до 43 мин|Комплект: 3 батареи, пульт DJI RC, сумка, ND-фильтры",
                "images/drone_dji.svg",
                1,
            ),
            (
                "Canon EOS R6 Mark II",
                "camera",
                11500,
                "Скоростная съёмка до 40 к/с, стабилизация IBIS 8 ступеней, Dual Pixel AF",
                "Матрица: 24.2 МП Full-Frame CMOS|Серийная съёмка: до 40 кадров/сек|Комплект: 2 аккумулятора LP-E6NH, ремень, кейс",
                "images/camera_canon.svg",
                1,
            ),
            (
                "Rode Wireless PRO",
                "sound",
                4500,
                "Двухканальная радиосистема с записью 32-bit float и петличками",
                "Дальность: до 260 м в прямой видимости|Запись: встроенная память 32 ГБ (32-bit float)|Комплект: 2 передатчика, приёмник, зарядный кейс",
                "images/mic_rode.svg",
                1,
            ),
            (
                "Aputure Amaran 200d",
                "sound",
                6000,
                "Студийный светодиодный моноблок 200 Вт, CRI 95+, байонет Bowens",
                "Мощность: 200 Вт, 5600K дневной свет|Управление: приложение Sidus Link|Комплект: стойка 2.6 м, софтбокс Light Dome SE",
                "images/light_aputure.svg",
                1,
            ),
            (
                "MacBook Pro 16 M3",
                "camera",
                15000,
                "Рабочая станция для монтажа 4K/8K видео на площадке, 36 ГБ RAM",
                "Процессор: Apple M3 Pro (12-core CPU / 18-core GPU)|Память: 36 ГБ ОЗУ, 1 ТБ SSD|ПО: DaVinci Resolve Studio, Adobe Premiere Pro",
                "images/laptop_mac.svg",
                1,
            ),
            (
                "DJI Air 3 Fly More",
                "drone",
                13500,
                "Двойная камера 24 мм и 70 мм, 46 минут полёта, всенаправленные датчики",
                "Камеры: Широкоугольная + 3x телеобъектив 48 МП|Время полёта: до 46 мин|Комплект: 3 АКБ, хаб зарядки, пульт DJI RC 2",
                "images/drone_dji.svg",
                1,
            ),
            (
                "Sony FX3 Cinema Line",
                "camera",
                22000,
                "Компактная кинокамера Full-Frame с активным охлаждением и S-Cinetone",
                "Матрица: 10.2 МП Full-Frame (ISO до 409600)|Видео: 4K 120fps, XLR-ручка в комплекте|Комплект: 3 АКБ NP-FZ100, клетка SmallRig",
                "images/camera_sony.svg",
                1,
            ),
        ]
        cur.executemany(
            """
            INSERT INTO equipment (title, category, price_per_day, description, specs, image_url, is_available)
            VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            seed_equipment,
        )

        # Тестовые заявки в таблице bookings
        seed_bookings = [
            (1, "Алихан Сериков", "+7 777 123-45-67", "confirmed"),
            (2, "Диана Нурланова", "@diana_video", "new"),
        ]
        cur.executemany(
            """
            INSERT INTO bookings (equipment_id, client_name, client_contact, status)
            VALUES (?, ?, ?, ?);
            """,
            seed_bookings,
        )

    conn.commit()
    conn.close()
