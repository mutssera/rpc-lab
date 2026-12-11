"""REST API for pharmacy medicine inventory."""

from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
import sqlite3

from database import get_connection, initialize_database
from models import Medicine, MedicineCreate, MedicinePage, MedicineUpdate, PharmacyOverview


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="Pharmacy Inventory API",
    description="REST API для учёта лекарств, цен и остатков в аптеке.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def database_dependency():
    with get_connection() as connection:
        yield connection


Database = Annotated[sqlite3.Connection, Depends(database_dependency)]


def now_utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def medicine_values(payload: MedicineCreate | MedicineUpdate) -> tuple:
    values = payload.model_dump()
    values["expiration_date"] = values["expiration_date"].isoformat()
    return (
        values["name"],
        values["active_ingredient"],
        values["manufacturer"],
        values["form"],
        values["dosage"],
        values["price"],
        values["quantity"],
        values["expiration_date"],
        values["description"],
    )


def get_medicine_or_404(connection: sqlite3.Connection, medicine_id: int) -> dict:
    row = connection.execute("SELECT * FROM medicines WHERE id = ?", (medicine_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Лекарство не найдено")
    return dict(row)


@app.get("/health", tags=["Служебные"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/medicines/expiring", response_model=list[Medicine], tags=["Лекарства"])
def list_expiring_medicines(
    connection: Database,
    days: Annotated[int, Query(ge=1, le=365)] = 30,
) -> list[dict]:
    end_date = (date.today() + timedelta(days=days)).isoformat()
    rows = connection.execute(
        """
        SELECT * FROM medicines
        WHERE expiration_date >= ? AND expiration_date <= ?
        ORDER BY expiration_date ASC
        """,
        (date.today().isoformat(), end_date),
    ).fetchall()
    return [dict(row) for row in rows]


@app.get("/medicines", response_model=MedicinePage, tags=["Лекарства"])
def list_medicines(
    connection: Database,
    search: Annotated[str | None, Query(max_length=120)] = None,
    manufacturer: Annotated[str | None, Query(max_length=120)] = None,
    min_price: Annotated[float | None, Query(ge=0)] = None,
    max_price: Annotated[float | None, Query(ge=0)] = None,
    sort_by: Literal["name", "price", "manufacturer", "expiration_date", "quantity"] = "name",
    sort_order: Literal["asc", "desc"] = "asc",
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> dict:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="min_price не может быть больше max_price")

    conditions: list[str] = []
    parameters: list[str | float] = []
    if search:
        pattern = f"%{search.strip()}%"
        conditions.append("(name LIKE ? OR active_ingredient LIKE ? OR manufacturer LIKE ?)")
        parameters.extend((pattern, pattern, pattern))
    if manufacturer:
        conditions.append("manufacturer LIKE ?")
        parameters.append(f"%{manufacturer.strip()}%")
    if min_price is not None:
        conditions.append("price >= ?")
        parameters.append(min_price)
    if max_price is not None:
        conditions.append("price <= ?")
        parameters.append(max_price)

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    total = connection.execute(
        f"SELECT COUNT(*) FROM medicines {where_clause}", parameters
    ).fetchone()[0]
    rows = connection.execute(
        f"SELECT * FROM medicines {where_clause} ORDER BY {sort_by} {sort_order.upper()}, id ASC LIMIT ? OFFSET ?",
        [*parameters, limit, skip],
    ).fetchall()
    return {"items": [dict(row) for row in rows], "total": total, "skip": skip, "limit": limit}


@app.get("/medicines/{medicine_id}", response_model=Medicine, tags=["Лекарства"])
def get_medicine(medicine_id: int, connection: Database) -> dict:
    return get_medicine_or_404(connection, medicine_id)


@app.post("/medicines", response_model=Medicine, status_code=status.HTTP_201_CREATED, tags=["Лекарства"])
def create_medicine(payload: MedicineCreate, connection: Database) -> dict:
    timestamp = now_utc()
    cursor = connection.execute(
        """
        INSERT INTO medicines (
            name, active_ingredient, manufacturer, form, dosage, price,
            quantity, expiration_date, description, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (*medicine_values(payload), timestamp, timestamp),
    )
    connection.commit()
    return get_medicine_or_404(connection, cursor.lastrowid)


@app.put("/medicines/{medicine_id}", response_model=Medicine, tags=["Лекарства"])
def update_medicine(medicine_id: int, payload: MedicineUpdate, connection: Database) -> dict:
    get_medicine_or_404(connection, medicine_id)
    connection.execute(
        """
        UPDATE medicines SET
            name = ?, active_ingredient = ?, manufacturer = ?, form = ?, dosage = ?,
            price = ?, quantity = ?, expiration_date = ?, description = ?, updated_at = ?
        WHERE id = ?
        """,
        (*medicine_values(payload), now_utc(), medicine_id),
    )
    connection.commit()
    return get_medicine_or_404(connection, medicine_id)


@app.delete("/medicines/{medicine_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Лекарства"])
def delete_medicine(medicine_id: int, connection: Database) -> Response:
    get_medicine_or_404(connection, medicine_id)
    connection.execute("DELETE FROM medicines WHERE id = ?", (medicine_id,))
    connection.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/manufacturers", response_model=list[str], tags=["Справочники"])
def list_manufacturers(connection: Database) -> list[str]:
    rows = connection.execute(
        "SELECT DISTINCT manufacturer FROM medicines ORDER BY manufacturer COLLATE NOCASE"
    ).fetchall()
    return [row[0] for row in rows]


@app.get("/stats/overview", response_model=PharmacyOverview, tags=["Аналитика"])
def get_overview(connection: Database) -> dict:
    expiring_by = (date.today() + timedelta(days=30)).isoformat()
    row = connection.execute(
        """
        SELECT
            COUNT(*) AS medicine_count,
            COALESCE(SUM(quantity), 0) AS package_count,
            COALESCE(SUM(price * quantity), 0) AS inventory_value,
            COALESCE(SUM(CASE WHEN expiration_date >= ? AND expiration_date <= ? THEN 1 ELSE 0 END), 0) AS expiring_soon_count,
            COALESCE(SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_count
        FROM medicines
        """,
        (date.today().isoformat(), expiring_by),
    ).fetchone()
    return dict(row)
