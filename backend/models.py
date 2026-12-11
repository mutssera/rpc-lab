"""Pydantic request and response models for pharmacy inventory records."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class MedicineFields(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=120, description="Наименование препарата")
    active_ingredient: str = Field(min_length=1, max_length=120, description="Действующее вещество")
    manufacturer: str = Field(min_length=1, max_length=120, description="Производитель")
    form: str = Field(min_length=1, max_length=60, description="Лекарственная форма")
    dosage: str = Field(min_length=1, max_length=60, description="Дозировка или фасовка")
    price: float = Field(gt=0, le=1_000_000, allow_inf_nan=False, description="Цена в рублях")
    quantity: int = Field(ge=0, le=1_000_000, description="Количество упаковок на складе")
    expiration_date: date = Field(description="Срок годности")
    description: str = Field(default="", max_length=1000, description="Описание препарата")


class MedicineCreate(MedicineFields):
    pass


class MedicineUpdate(MedicineFields):
    pass


class Medicine(MedicineFields):
    id: int
    created_at: datetime
    updated_at: datetime


class MedicinePage(BaseModel):
    items: list[Medicine]
    total: int
    skip: int
    limit: int


class PharmacyOverview(BaseModel):
    medicine_count: int
    package_count: int
    inventory_value: float
    expiring_soon_count: int
    out_of_stock_count: int
