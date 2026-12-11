"""SQLite connection and initialization helpers for the pharmacy API."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Iterator


DEFAULT_DATABASE_PATH = Path(__file__).resolve().parent / "pharmacy.db"
DATABASE_PATH = Path(os.getenv("PHARMACY_DB_PATH", str(DEFAULT_DATABASE_PATH)))


def connect() -> sqlite3.Connection:
    """Open a configured SQLite connection."""
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()


def initialize_database() -> None:
    """Create the schema and insert demo records on first startup."""
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS medicines (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                active_ingredient TEXT NOT NULL,
                manufacturer TEXT NOT NULL,
                form TEXT NOT NULL,
                dosage TEXT NOT NULL,
                price REAL NOT NULL CHECK (price > 0),
                quantity INTEGER NOT NULL CHECK (quantity >= 0),
                expiration_date TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        count = connection.execute("SELECT COUNT(*) FROM medicines").fetchone()[0]
        if count == 0:
            today = date.today()
            samples = [
                ("Парацетамол", "Парацетамол", "Фармстандарт", "Таблетки", "500 мг", 89.90, 120, today + timedelta(days=540), "Жаропонижающее и обезболивающее средство."),
                ("Ибупрофен", "Ибупрофен", "Озон", "Таблетки", "200 мг", 126.50, 86, today + timedelta(days=420), "Нестероидное противовоспалительное средство."),
                ("Цетиризин", "Цетиризин", "Сандоз", "Таблетки", "10 мг", 174.00, 45, today + timedelta(days=310), "Средство для облегчения симптомов аллергии."),
                ("Амоксициллин", "Амоксициллин", "Синтез", "Капсулы", "500 мг", 238.00, 28, today + timedelta(days=270), "Антибактериальный препарат. Отпускается по рецепту."),
                ("Хлоргексидин", "Хлоргексидин", "Реневал", "Раствор", "0,05% · 100 мл", 72.00, 64, today + timedelta(days=35), "Антисептический раствор для наружного применения."),
                ("Витамин D3", "Колекальциферол", "Эвалар", "Капли", "500 МЕ/капля", 419.00, 32, today + timedelta(days=600), "Биологически активная добавка к пище."),
                ("Назальный спрей", "Ксилометазолин", "Вертекс", "Спрей", "0,1% · 10 мл", 153.80, 0, today + timedelta(days=180), "Спрей для симптоматического лечения заложенности носа."),
                ("Лоратадин", "Лоратадин", "Тева", "Таблетки", "10 мг", 98.00, 17, today + timedelta(days=18), "Антигистаминное средство."),
            ]
            timestamp = datetime.now(timezone.utc).isoformat()
            connection.executemany(
                """
                INSERT INTO medicines (
                    name, active_ingredient, manufacturer, form, dosage,
                    price, quantity, expiration_date, description, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (*sample[:7], sample[7].isoformat(), sample[8], timestamp, timestamp)
                    for sample in samples
                ],
            )
        connection.commit()
