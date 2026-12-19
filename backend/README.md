# Korzinka API

Backend for the Korzinka 3D shop. Web and mobile apps use it for categories, products, customers and orders.

Stack: Node.js, NestJS 12, TypeORM, PostgreSQL, Swagger.

**API docs (Swagger):** open `/docs` on the running server, for example `http://localhost:3000/docs`.
**Building the web or mobile app?** Read [API_GUIDE.md](../API_GUIDE.md): screens, calls, errors and Flutter and TypeScript examples.

The raw OpenAPI file is at `/docs/json` and in [openapi.json](../openapi.json). You can import it into Postman or generate a client for Flutter or TypeScript from it.

## Admin panel

Routes for the shop apps (catalog, sign-up, placing an order) are public. Everything else needs an admin token:

1. `POST /auth/login` with `{ "username": "admin", "password": "..." }`
2. Send the `accessToken` you get back as `Authorization: Bearer <token>`. In Swagger: press **Authorize** and paste it.

| Role | Can do |
|---|---|
| `super_admin` | Everything, including adding, blocking and deleting admins |
| `admin` | Categories, products, customers, orders |
| `manager` | View customers and orders, change order status, change stock |

The first `super_admin` is created on first start from `ADMIN_USERNAME` / `ADMIN_PASSWORD`. If `ADMIN_PASSWORD` is empty, a random password is printed in the logs once. After 5 wrong passwords a username is blocked for 15 minutes.

### New orders in Telegram

Put a bot token from [@BotFather](https://t.me/BotFather) in `TELEGRAM_BOT_TOKEN`. Each super admin then connects their own Telegram in the panel (**Профил**): `POST /admin/telegram/link` gives a one-time link to the bot, and pressing **Start** there within 10 minutes connects the chat. From then on every new order (website, customer account or the panel) is sent to all connected super admins with the customer's name, phone, address and goods.

- Nobody else gets messages: a Start without a link, a group chat, a blocked or demoted admin are all ignored.
- The message is sent after the order is saved. If Telegram is slow or down the order is not affected; sending is tried 4 times.
- Keep the token secret. If it leaks, use `/revoke` in @BotFather and put the new one here.
- A local and a live server can share one bot, but each has its own connections.

## Endpoints

🔓 public, 🔒 admin token (role in brackets; `super_admin` can always do everything).

| Area | Method and path | What it does |
|---|---|---|
| Auth | 🔓 `POST /auth/login` | Admin sign-in, returns a token |
| | 🔒 `GET /auth/me` | The signed-in admin |
| | 🔒 `PATCH /auth/password` | Change my password |
| Dashboard | 🔒 `GET /admin/dashboard` | Totals, revenue, orders by status, daily sales (`days`), top products, low stock (`lowStock`), latest orders |
| Admins | 🔒 `GET/POST /admin/admins`, `GET/PATCH/DELETE /admin/admins/:id` | Manage admins (super_admin) |
| Telegram | 🔒 `GET/DELETE /admin/telegram`, `POST /admin/telegram/link`, `POST /admin/telegram/test` | New orders in my Telegram: status, connect, test message, stop (super_admin) |
| System | 🔓 `GET /` | API name and version |
| | 🔓 `GET /health` | Checks the database |
| Categories | 🔓 `GET /categories` | List, with product count |
| | 🔓 `GET /categories/:id`, `GET /categories/slug/:slug` | One category |
| | 🔒 `POST /categories` | Create (admin) |
| | 🔒 `PATCH /categories/:id` | Update (admin) |
| | 🔒 `DELETE /categories/:id` | Delete, only when empty (admin) |
| Products | 🔓 `GET /products` | List. Filters: `search`, `categoryId`, `category` (slug), `minPrice`, `maxPrice`, `onSale`, `inStock`, `includeInactive`, `sort` (`newest`, `price_asc`, `price_desc`, `name`) |
| | 🔓 `GET /products/:id`, `GET /products/sku/:sku` | One product |
| | 🔒 `POST /products` | Create (admin) |
| | 🔒 `PATCH /products/:id` | Update (admin) |
| | 🔒 `PATCH /products/:id/stock` | Add to or take from stock: `{ "delta": 10 }` (admin, manager) |
| | 🔒 `DELETE /products/:id` | Delete (admin) |
| Customers | 🔒 `GET /customers` | List, `search` by name, phone or email (admin, manager) |
| | 🔒 `GET /customers/:id` | One customer (admin, manager) |
| | 🔒 `GET /customers/:id/orders` | That customer's orders (admin, manager) |
| | 🔓 `POST /customers` | Register |
| | 🔒 `PATCH /customers/:id` | Update (admin) |
| | 🔒 `DELETE /customers/:id` | Delete, only without orders (admin) |
| Orders | 🔒 `GET /orders` | List, filter by `status`, `customerId` (admin, manager) |
| | 🔒 `GET /orders/:id` | One order with items (admin, manager) |
| | 🔓 `POST /orders` | Place an order. Checks and takes stock, counts the total |
| | 🔒 `PATCH /orders/:id` | Change address or note, new orders only (admin, manager) |
| | 🔒 `PATCH /orders/:id/status` | `new → confirmed → delivering → delivered`. `new` or `confirmed` → `cancelled` returns stock (admin, manager) |
| | 🔒 `DELETE /orders/:id` | Delete a new or cancelled order (admin) |

Every list takes `page` and `limit` (max 100) and returns:

```json
{ "data": [ ... ], "meta": { "total": 26, "page": 1, "limit": 20, "totalPages": 2 } }
```

Prices are whole TJS (somoni). Errors come as `{ "statusCode": 404, "message": "..." }`: 400 bad input, 401 no or bad token, 403 role not allowed, 404 not found, 409 conflict (duplicate, not enough stock, not allowed status change), 429 too many wrong passwords.

### Example: place an order

```http
POST /orders
Content-Type: application/json

{
  "customerId": 1,
  "items": [{ "productId": 6, "quantity": 2 }],
  "deliveryAddress": "Душанбе, хиёбони Рӯдакӣ 25, хонаи 12",
  "note": "Call before coming"
}
```

## Run locally

**Windows, quickest:** double-click `start.bat`. It needs Node.js 22+ and PostgreSQL 18 installed, creates its own database in `.localdb` (no PostgreSQL password needed), builds and starts the API on port 3000, and prints the Swagger address for this computer and for others on the same Wi-Fi. Put `ADMIN_PASSWORD` and `JWT_SECRET` in `.env` first (see `.env.example`), and use `DATABASE_URL=postgres://postgres@localhost:5433/korzinka`. `stop-db.bat` stops the database.

**Any system:** needs Node.js 22+ and PostgreSQL.

```bash
npm install
cp .env.example .env        # then put your PostgreSQL password in DB_PASSWORD
createdb -U postgres korzinka
npm run start:dev
```

Open http://localhost:3000/docs. On first start the empty database is filled with 8 categories and 26 sample products (turn off with `SEED_DATA=false`).

```bash
npm test         # unit tests
npm run build    # compile to dist/
```

## Deploy to Railway

1. In Railway: **New Project → Deploy from GitHub repo** → pick `m1rzzoevv-ctrl/Paykar.tj`.
2. In the service **Settings**: **Root Directory** = `backend`, and **Config-as-code → Railway Config File** = `/backend/railway.json`.
3. In the same project: **+ New → Database → PostgreSQL**.
4. Open the API service → **Variables** and add:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `ADMIN_PASSWORD` = a strong password for the first admin
   - `JWT_SECRET` = 32+ random characters
   - `TELEGRAM_BOT_TOKEN` = the bot that tells super admins about new orders (optional)
5. **Settings → Networking → Generate Domain**.
6. Open `https://<your-domain>/docs`.

`railway.json` sets the build and start commands and the `/health` check.

## Settings

See `.env.example`. Main ones: `DATABASE_URL`, `PORT`, `DB_SYNC` (creates tables from code; set to `false` once you move to migrations), `SEED_DATA`, `CORS_ORIGINS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `TELEGRAM_BOT_TOKEN`.

## Note

Shop customers have no sign-in yet: placing an order and registering are open, and only admins can read orders and customers. Add customer sign-in before mobile users need their own order history.
