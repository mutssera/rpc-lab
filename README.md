# Учёт лекарств в аптеке

Backend предоставляет REST API на FastAPI и хранит записи в SQLite. React-интерфейс использует это API для просмотра, поиска, добавления, изменения и удаления лекарств.

## Запуск backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

При первом запуске создаётся файл `pharmacy.db` и добавляются демонстрационные лекарства. Интерактивная документация API доступна по адресу `http://localhost:8000/docs`, альтернативная документация - `http://localhost:8000/redoc`.

## Запуск frontend

В отдельном терминале из каталога `solution/frontend`:

```bash
npm install
npm run dev
```

Адрес Vite по умолчанию - `http://localhost:5173`. По умолчанию frontend обращается к `http://localhost:8000`. Чтобы изменить адрес API, необходимо скопировать `.env.example` в `.env` и задать `VITE_API_URL`. Разрешённые origins для CORS по умолчанию — `http://localhost:5173` и `http://127.0.0.1:5173`.

## Страницы интерфейса

- `/` — сводка, список лекарств, остатки и действия CRUD.
- `/medicines/new` и `/medicines/:id/edit` — создание и редактирование записи.
- `/search` — поиск по названию или действующему веществу, фильтры по производителю и цене, сортировка.
- `/medicines/:id` — подробная карточка лекарства.

## Основные маршруты API

| Метод | Маршрут | Назначение |
| --- | --- | --- |
| `GET` | `/health` | Проверка доступности API |
| `GET` | `/medicines` | Список с фильтрами, сортировкой и пагинацией |
| `GET` | `/medicines/{id}` | Получить лекарство |
| `POST` | `/medicines` | Добавить лекарство |
| `PUT` | `/medicines/{id}` | Изменить лекарство |
| `DELETE` | `/medicines/{id}` | Удалить лекарство |
| `GET` | `/medicines/expiring?days=30` | Лекарства со скорым окончанием срока годности |
| `GET` | `/manufacturers` | Список производителей |
| `GET` | `/stats/overview` | Сводная статистика аптеки |

`GET /medicines` принимает `search`, `manufacturer`, `min_price`, `max_price`, `sort_by`, `sort_order`, `skip` и `limit`. Для `sort_by` допустимы `name`, `price`, `manufacturer`, `expiration_date` и `quantity`. Размер страницы ограничен 100 записями. Поля запроса валидируются Pydantic, включая положительную цену и неотрицательный остаток.

## Примеры запросов

Получить лекарства производителя «Озон» стоимостью от 100 до 500 рублей:

```bash
curl 'http://localhost:8000/medicines?manufacturer=Озон&min_price=100&max_price=500&sort_by=price&sort_order=asc'
```

Добавить лекарство:

```bash
curl -X POST 'http://localhost:8000/medicines' \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Новый препарат",
    "active_ingredient": "Действующее вещество",
    "manufacturer": "Производитель",
    "form": "Таблетки",
    "dosage": "250 мг · 10 шт.",
    "price": 199.9,
    "quantity": 25,
    "expiration_date": "2027-12-31",
    "description": "Описание препарата"
  }'
```