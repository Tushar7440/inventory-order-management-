# Inventory & Order Management System

A simplified Inventory & Order Management System for managing **products**,
**customers**, **orders**, and **inventory tracking**.

- **Backend:** Python + FastAPI
- **Frontend:** React (Vite)
- **Database:** PostgreSQL
- **Packaging:** Docker + Docker Compose
- **Config:** environment variables only — no hardcoded credentials

---

## Business rules enforced

| Rule | Where |
|------|-------|
| Product SKUs are unique | DB unique constraint + `409` on conflict |
| Customer emails are unique | DB unique constraint + `409` on conflict |
| Email format validated | Pydantic `EmailStr` |
| Order quantity must be > 0 | request schema validation |
| Orders rejected when stock is insufficient | `409` + full rollback |
| Stock reduced automatically when an order is placed | atomic DB transaction |
| No overselling under concurrent orders | `SELECT ... FOR UPDATE` row lock |

---

## Architecture

```
Browser ──► Frontend (React/Vite, served by nginx :3000)
                 │  calls /api/*
                 ▼
            Backend (FastAPI :8000)  ──►  PostgreSQL :5432
```

In Docker, nginx proxies `/api` to the backend, so the browser only talks to the
frontend origin (no CORS issues). In local dev, the Vite dev server proxies
`/api` to `http://localhost:8000`.

---

## Option A — Run everything with Docker (recommended)

**Prerequisites:** Docker Desktop (includes Docker Compose).

```bash
# from the project root: inventory-order-management/
cp .env.example .env          # then edit POSTGRES_PASSWORD etc.
docker compose up --build
```

Then open:

- **Frontend UI:** http://localhost:3000
- **API docs (Swagger):** http://localhost:8000/docs
- **Health check:** http://localhost:8000/api/health

Stop and remove containers:

```bash
docker compose down           # keep data
docker compose down -v        # also wipe the Postgres volume
```

> The backend waits for Postgres to be ready and creates the tables
> automatically on first start. No manual migration step is needed.

### Optional: load sample data

```bash
docker compose exec backend python seed.py
```

---

## Option B — Run locally without Docker

**Prerequisites:** Python 3.12+, Node.js 20+, and a running PostgreSQL 14+.

### 1. PostgreSQL

You need a running PostgreSQL server with a database named `inventory`.

> 📖 **Full from-scratch instructions (install, create role/db, verify,
> troubleshoot) are in [docs/POSTGRES_SETUP.md](docs/POSTGRES_SETUP.md).**

Quickest path — run Postgres in Docker while developing the apps natively:

```bash
docker run --name inv-pg -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=inventory -p 5432:5432 -d postgres:16-alpine
```

Or install it natively (macOS): `brew install postgresql@16 && brew services start postgresql@16`
— see the setup doc for the role/database step.

### 2. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env                 # edit if your DB creds differ
# load env vars into the shell:
export $(grep -v '^#' .env | xargs)  # macOS/Linux

uvicorn app.main:app --reload --port 8000
```

Backend now runs at http://localhost:8000 (docs at `/docs`).

Optional sample data: `python seed.py`

### 3. Frontend (React)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server proxies `/api` to the backend on
port 8000 (configurable via `VITE_PROXY_TARGET`).

---

## Environment variables

### Root `.env` (Docker Compose)

| Variable | Default | Purpose |
|----------|---------|---------|
| `POSTGRES_USER` | `postgres` | DB user |
| `POSTGRES_PASSWORD` | `change-me-in-prod` | DB password |
| `POSTGRES_DB` | `inventory` | DB name |
| `POSTGRES_PORT` | `5432` | host port for Postgres |
| `BACKEND_PORT` | `8000` | host port for the API |
| `FRONTEND_PORT` | `3000` | host port for the UI |
| `CORS_ORIGINS` | `*` | allowed browser origins |

### Backend `backend/.env` (native run)

Either set a single `DATABASE_URL`, or the `POSTGRES_*` parts. See
[`backend/.env.example`](backend/.env.example). `postgres://` URLs are
automatically normalized to `postgresql://`.

---

## API reference

Base path: `/api`

### Products
| Method | Path | Body |
|--------|------|------|
| GET | `/api/products` | — |
| GET | `/api/products/{id}` | — |
| POST | `/api/products` | `{ sku, name, description?, price, stock_quantity }` |
| PATCH | `/api/products/{id}` | any of `name, description, price, stock_quantity` |
| DELETE | `/api/products/{id}` | — |

### Customers
| Method | Path | Body |
|--------|------|------|
| GET | `/api/customers` | — |
| GET | `/api/customers/{id}` | — |
| POST | `/api/customers` | `{ name, email }` |
| DELETE | `/api/customers/{id}` | — |

### Orders
| Method | Path | Body |
|--------|------|------|
| GET | `/api/orders` | — |
| GET | `/api/orders/{id}` | — |
| POST | `/api/orders` | `{ customer_id, items: [{ product_id, quantity }] }` |

---

## Quick API walkthrough (curl)

```bash
API=http://localhost:8000/api

# 1. Create a product with 3 in stock
curl -s -X POST $API/products -H 'Content-Type: application/json' \
  -d '{"sku":"SKU-001","name":"Widget","price":100,"stock_quantity":3}'

# 2. Try to create a duplicate SKU -> 409 conflict
curl -s -X POST $API/products -H 'Content-Type: application/json' \
  -d '{"sku":"SKU-001","name":"Dup","price":1,"stock_quantity":1}'

# 3. Create a customer
curl -s -X POST $API/customers -H 'Content-Type: application/json' \
  -d '{"name":"Asha","email":"asha@example.com"}'

# 4. Place an order for 2 units -> stock drops to 1
curl -s -X POST $API/orders -H 'Content-Type: application/json' \
  -d '{"customer_id":1,"items":[{"product_id":1,"quantity":2}]}'

# 5. Order 5 more -> 409, insufficient stock, nothing changes
curl -s -X POST $API/orders -H 'Content-Type: application/json' \
  -d '{"customer_id":1,"items":[{"product_id":1,"quantity":5}]}'
```

---

## Project structure

```
inventory-order-management/
├── docker-compose.yml        # db + backend + frontend
├── .env.example              # root config for compose
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── seed.py               # optional sample data
│   └── app/
│       ├── main.py           # app + startup (waits for DB, creates tables)
│       ├── config.py         # env-driven settings
│       ├── database.py       # engine, session, get_db dependency
│       ├── models.py         # Product, Customer, Order, OrderItem
│       ├── schemas.py        # Pydantic request/response models
│       └── routers/
│           ├── products.py
│           ├── customers.py
│           └── orders.py     # stock validation + atomic reduction
└── frontend/
    ├── Dockerfile            # build with Vite, serve with nginx
    ├── nginx.conf            # SPA + /api proxy
    ├── package.json
    ├── vite.config.js        # dev proxy to backend
    └── src/
        ├── App.jsx, main.jsx, api.js, styles.css
        └── pages/ Products.jsx, Customers.jsx, Orders.jsx
```

---

## Deployment notes (optional)

The app is container-ready for free hosting platforms:

- **Database:** a managed free Postgres (e.g. Neon, Supabase, Railway). Copy the
  connection string into the backend's `DATABASE_URL`.
- **Backend:** deploy `backend/` as a Docker service (Render, Railway, Fly.io).
  Set `DATABASE_URL` and `CORS_ORIGINS` (your frontend URL) as env vars.
- **Frontend:** build `frontend/` and serve the static `dist/` (Netlify, Vercel,
  or the included nginx image). Set `VITE_API_BASE` to the public backend URL,
  or keep the nginx `/api` proxy and point it at the backend.

Keep all credentials in the platform's environment/secret manager — never commit
a real `.env`.

---

## Notes

- Tables are created automatically on backend startup; no migration tool is
  required for this assessment. For production, add Alembic migrations.
- Money is stored as `NUMERIC` in Postgres and computed with `Decimal` on the
  server to avoid floating-point rounding.
```
