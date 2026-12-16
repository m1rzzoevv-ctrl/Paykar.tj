# Korzinka API

Backend for the Korzinka 3D shop. Web and mobile apps use it for categories, products, customers and orders.

Stack: Node.js, NestJS 12, TypeORM, PostgreSQL, Swagger.

**API docs (Swagger):** open `/docs` on the running server, for example `http://localhost:3000/docs`.
The raw OpenAPI file is at `/docs/json`. You can import it into Postman or generate a client for Flutter or TypeScript from it.

## Endpoints

| Area | Method and path | What it does |
|---|---|---|
| System | `GET /` | API name and version |
| | `GET /health` | Checks the database |
| Categories | `GET /categories` | List, with product count |
| | `GET /categories/:id`, `GET /categories/slug/:slug` | One category |
| | `POST /categories` | Create |
| | `PATCH /categories/:id` | Update |
| | `DELETE /categories/:id` | Delete (only when empty) |
| Products | `GET /products` | List. Filters: `search`, `categoryId`, `category` (slug), `minPrice`, `maxPrice`, `onSale`, `inStock`, `includeInactive`, `sort` (`newest`, `price_asc`, `price_desc`, `name`) |
| | `GET /products/:id`, `GET /products/sku/:sku` | One product |
| | `POST /products` | Create |
| | `PATCH /products/:id` | Update |
| | `PATCH /products/:id/stock` | Add to or take from stock: `{ "delta": 10 }` |
| | `DELETE /products/:id` | Delete |
| Customers | `GET /customers` | List, `search` by name, phone or email |
| | `GET /customers/:id` | One customer |
| | `GET /customers/:id/orders` | That customer's orders |
| | `POST /customers` | Register |
| | `PATCH /customers/:id` | Update |
| | `DELETE /customers/:id` | Delete (only without orders) |
| Orders | `GET /orders` | List, filter by `status`, `customerId` |
| | `GET /orders/:id` | One order with items |
| | `POST /orders` | Place an order. Checks and takes stock, counts the total |
| | `PATCH /orders/:id` | Change address or note (new orders only) |
| | `PATCH /orders/:id/status` | `new → confirmed → delivering → delivered`. `new` or `confirmed` → `cancelled` returns stock |
| | `DELETE /orders/:id` | Delete a new or cancelled order |

Every list takes `page` and `limit` (max 100) and returns:

```json
{ "data": [ ... ], "meta": { "total": 26, "page": 1, "limit": 20, "totalPages": 2 } }
```

Prices are whole UZS (so'm). Errors come as `{ "statusCode": 404, "message": "..." }`: 400 bad input, 404 not found, 409 conflict (duplicate, not enough stock, not allowed status change).

### Example: place an order

```http
POST /orders
Content-Type: application/json

{
  "customerId": 1,
  "items": [{ "productId": 6, "quantity": 2 }],
  "deliveryAddress": "Toshkent, Chilonzor 5-kvartal, 12-uy",
  "note": "Call before coming"
}
```

## Run locally

Needs Node.js 22+ and PostgreSQL.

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

1. In Railway: **New Project → Deploy from GitHub repo** → pick `Paykar-tj/korzinka-backend`.
2. In the same project: **+ New → Database → PostgreSQL**.
3. Open the API service → **Variables** and add `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`.
4. **Settings → Networking → Generate Domain**.
5. Open `https://<your-domain>/docs`.

`railway.json` sets the build and start commands and the `/health` check.

## Settings

See `.env.example`. Main ones: `DATABASE_URL`, `PORT`, `DB_SYNC` (creates tables from code; set to `false` once you move to migrations), `SEED_DATA`, `CORS_ORIGINS`.

## Note

There is no sign-in yet: anyone who has the URL can change data. Add authentication before real customers use it.
