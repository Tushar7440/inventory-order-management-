# PostgreSQL Setup — From Scratch

This guide explains, from zero, how to get a PostgreSQL database running and
connected to this project's backend. Pick **one** of the three options.

| Option | Best for | Manual DB setup needed? |
|--------|----------|--------------------------|
| **A. Docker Compose** | Just running the whole app | None — fully automated |
| **B. Standalone Postgres in Docker** | Running the backend natively while DB is in a container | Minimal |
| **C. Native install (Homebrew)** | No Docker, want Postgres on the host | Yes (create role + db) |

The backend needs only one thing from any of these: a working connection,
provided via environment variables (see [Wire it into the backend](#4-wire-it-into-the-backend)).

---

## What "setting up Postgres" means here

The app needs:
1. A running PostgreSQL **server** (the daemon, listening on a port — default `5432`).
2. A **database** (logical container for tables) — this project uses `inventory`.
3. A **role/user** with a **password** that can read/write that database.
4. The backend pointed at it via env vars.

You do **not** need to create any tables by hand — the backend creates them
automatically on startup (`Base.metadata.create_all`).

---

## Option A — Docker Compose (recommended, zero manual setup)

This is already wired in [`docker-compose.yml`](../docker-compose.yml). Postgres,
backend, and frontend all come up together, the database is created for you, and
the backend waits for it to be ready.

### A.1 Install a Docker engine (one-time)

You have two common choices on macOS:

**Docker Desktop** — download from https://www.docker.com/products/docker-desktop
and launch the app.

**Colima** (lightweight, CLI-only — already installed on this machine):
```bash
brew install colima docker docker-compose   # if not already installed
colima start                                 # starts the Docker daemon in a VM
docker info                                   # should print server details
```
Stop it later with `colima stop`.

### A.2 Run it

```bash
cd inventory-order-management
cp .env.example .env        # sets POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB
# edit .env and change POSTGRES_PASSWORD to something real
docker compose up --build
```

What happens:
- The `db` service starts `postgres:16-alpine` with the user/password/db from `.env`.
- A named volume `pgdata` persists the data across restarts.
- A healthcheck (`pg_isready`) gates the backend until Postgres accepts connections.

That's it — Postgres is fully set up. Verify:

```bash
docker compose ps                          # db should be "healthy"
docker compose exec db psql -U postgres -d inventory -c '\dt'   # list tables
```

### A.3 Common Compose commands

```bash
docker compose down         # stop, keep data
docker compose down -v      # stop AND delete the database volume (fresh start)
docker compose logs -f db   # watch Postgres logs
```

---

## Option B — Standalone Postgres in Docker (DB in a container, backend on host)

Use this when you want to run the FastAPI backend natively (`uvicorn --reload`)
but don't want to install Postgres on your Mac.

```bash
docker run --name inv-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=inventory \
  -p 5432:5432 \
  -v inv-pgdata:/var/lib/postgresql/data \
  -d postgres:16-alpine
```

This single command:
- starts a Postgres server on `localhost:5432`,
- creates user `postgres` / password `postgres`,
- creates the `inventory` database,
- persists data in the `inv-pgdata` volume.

Manage it:
```bash
docker ps                       # see it running
docker logs -f inv-pg           # logs
docker exec -it inv-pg psql -U postgres -d inventory   # open a SQL shell
docker stop inv-pg              # stop
docker start inv-pg             # start again
docker rm -f inv-pg && docker volume rm inv-pgdata     # delete completely
```

Then run the backend natively → see [Wire it into the backend](#4-wire-it-into-the-backend).

---

## Option C — Native install on macOS (Homebrew)

Use this if you don't want Docker at all.

### C.1 Install and start the server

```bash
brew install postgresql@16
brew services start postgresql@16      # runs Postgres now and on every login
```

Add the tools to your PATH (Apple Silicon path shown; add to `~/.zshrc` to persist):
```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

Verify the server is up:
```bash
pg_isready                # expect: ... accepting connections
psql postgres -c '\conninfo'
```

> **Important Homebrew detail:** a Homebrew install creates a superuser named
> after your **macOS username** (e.g. `saurabh.pandey`), *not* `postgres`. The
> next step creates the `postgres` role this project expects so the defaults
> just work.

### C.2 Create the role, password, and database

Open a SQL shell as your default superuser:
```bash
psql postgres
```

Run (change the password to something real):
```sql
CREATE ROLE postgres WITH LOGIN PASSWORD 'postgres' CREATEDB;
CREATE DATABASE inventory OWNER postgres;
\q
```

Verify you can connect as that role:
```bash
psql "postgresql://postgres:postgres@localhost:5432/inventory" -c '\conninfo'
```

Stop / restart the server later:
```bash
brew services stop postgresql@16
brew services restart postgresql@16
```

> On **Linux**: `sudo apt install postgresql`, then `sudo -u postgres psql` and
> run the same `CREATE ROLE` / `CREATE DATABASE` SQL.
> On **Windows**: use the EnterpriseDB installer, which prompts for a `postgres`
> password during setup, then create the `inventory` database in pgAdmin.

---

## 4. Wire it into the backend

The backend reads its connection from **environment variables**
([`backend/app/config.py`](../backend/app/config.py)). You can supply either a
full URL or the individual parts. A `postgres://` URL is auto-normalized to
`postgresql://`.

For a **native backend run** (Options B or C), create `backend/.env`:

```bash
cd backend
cp .env.example .env
```

Edit it to match your Postgres:
```dotenv
# either one line:
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/inventory

# or the parts (used only if DATABASE_URL is unset):
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=inventory
```

Load the vars and start the backend:
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export $(grep -v '^#' .env | xargs)      # macOS/Linux: load .env into the shell
uvicorn app.main:app --reload --port 8000
```

(For **Option A**, you don't touch this — Compose injects the env vars into the
backend container automatically.)

---

## 5. Verify the connection works

```bash
# 1. Backend reports healthy (it only becomes healthy after the DB is reachable)
curl -s http://localhost:8000/api/health        # -> {"status":"ok"}

# 2. Tables were created on startup
#    Docker Compose:
docker compose exec db psql -U postgres -d inventory -c '\dt'
#    Standalone container:
docker exec -it inv-pg psql -U postgres -d inventory -c '\dt'
#    Native:
psql "postgresql://postgres:postgres@localhost:5432/inventory" -c '\dt'
```

Expected tables: `products`, `customers`, `orders`, `order_items`.

Insert sample rows (optional):
```bash
# native / standalone:
python backend/seed.py
# docker compose:
docker compose exec backend python seed.py
```

---

## 6. Inspecting data

Open a SQL shell (pick the line matching your setup), then query:

```sql
SELECT id, sku, name, price, stock_quantity FROM products;
SELECT id, name, email FROM customers;
SELECT * FROM orders;
SELECT * FROM order_items;
\dt          -- list tables
\d products  -- describe a table
\q           -- quit
```

Prefer a GUI? Any of these connect with host `localhost`, port `5432`, db
`inventory`, user/password as configured: **TablePlus**, **DBeaver**, **pgAdmin**.

---

## 7. Reset / start over

| Setup | Wipe all data |
|-------|---------------|
| Docker Compose | `docker compose down -v` then `docker compose up` |
| Standalone container | `docker rm -f inv-pg && docker volume rm inv-pgdata` |
| Native | `psql postgres -c 'DROP DATABASE inventory;'` then recreate (C.2) |

The backend recreates the empty tables on its next startup.

---

## 8. Troubleshooting

**`connection refused` / backend can't reach the DB**
- Is the server running? `pg_isready` (native) / `docker ps` (container).
- Right port? Default `5432`. If another Postgres already uses it, change the
  host port (`POSTGRES_PORT` in `.env`) and your `DATABASE_URL`.

**`password authentication failed`**
- The password in `DATABASE_URL` / `POSTGRES_PASSWORD` must match the role's
  actual password. For native installs, reset it:
  `psql postgres -c "ALTER ROLE postgres PASSWORD 'postgres';"`

**`database "inventory" does not exist`**
- Create it: `createdb inventory` (native) or
  `psql postgres -c 'CREATE DATABASE inventory;'`.

**`role "postgres" does not exist` (native Homebrew)**
- Expected — Homebrew uses your macOS username as superuser. Create the role:
  `psql postgres -c "CREATE ROLE postgres WITH LOGIN PASSWORD 'postgres' CREATEDB;"`

**Docker daemon not running**
- `colima start` (or open Docker Desktop), then `docker info` to confirm.

**Port 5432 already in use**
- Another Postgres is running. Either stop it
  (`brew services stop postgresql@16`) or map a different host port and update
  the connection string.

**Backend starts before DB is ready**
- Handled automatically: the backend retries the initial connection and Compose
  gates it behind a Postgres healthcheck. If you bypass Compose, just ensure
  Postgres is up first.
