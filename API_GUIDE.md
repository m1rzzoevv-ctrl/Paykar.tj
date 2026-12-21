# Korzinka API: guide for web and mobile developers

This is how the shop website, the mobile app and the admin panel talk to the backend.

- **Base URL:** `https://<railway-domain>` (ask the backend owner; locally `http://localhost:3000`)
- **Live docs (try every call):** `<base URL>/docs`
- **OpenAPI file:** [`openapi.json`](openapi.json) in this repo, or `<base URL>/docs/json`. Import it into Postman or Insomnia, or generate a typed client (see the end).
- All bodies are JSON. Send `Content-Type: application/json`.
- Prices are whole numbers in UZS (so'm). `14990` means 14 990 so'm.
- CORS is open to any site unless the server sets `CORS_ORIGINS`.

## Who uses what

| App | Calls | Token |
|---|---|---|
| Shop website and mobile app | Catalog, register a customer, place an order | No |
| Admin panel (web) | Everything: catalog editing, orders, customers, dashboard, admins | Yes, admin token |

## Lists and errors

Every list takes `page` (from 1) and `limit` (1-100, default 20) and returns:

```json
{
  "data": [ { "...": "..." } ],
  "meta": { "total": 26, "page": 1, "limit": 20, "totalPages": 2 }
}
```

Errors always look like this:

```json
{ "statusCode": 409, "message": "Not enough \"Sut 3.2%\": 3 left, 5 wanted", "error": "Conflict" }
```

For validation errors (400) `message` is a list of strings, one per problem. Show `message` to the user.

| Code | Meaning | What the app should do |
|---|---|---|
| 400 | Bad input | Show the message next to the form |
| 401 | No token, wrong token, expired token or blocked admin | Go to the sign-in screen |
| 403 | Signed in, but the role may not do this | Hide the button for this role |
| 404 | Not found | Show "not found" |
| 409 | Conflict: duplicate phone or slug, not enough stock, wrong order status | Show the message |
| 429 | 5 wrong passwords in a row | "Try again in 15 minutes" |

---

## Shop app (website and mobile)

### 1. Categories (menu)

`GET /categories?limit=100`

```json
{
  "data": [
    { "id": 2, "slug": "dairy", "nameUz": "Sut mahsulotlari", "nameRu": "Молочные продукты", "nameEn": "Dairy", "sortOrder": 2, "productCount": 4 }
  ],
  "meta": { "total": 8, "page": 1, "limit": 100, "totalPages": 1 }
}
```

Pick `nameUz`, `nameRu` or `nameEn` by the app language.

### 2. Products

`GET /products` with any of:

| Query | Example | Meaning |
|---|---|---|
| `category` | `dairy` | Category slug |
| `categoryId` | `2` | Or category id |
| `search` | `sut` | Search in name and brand |
| `minPrice`, `maxPrice` | `5000`, `50000` | Price range |
| `onSale` | `true` | Only discounted (has `oldPrice`) |
| `inStock` | `true` | Only `stock > 0` |
| `sort` | `price_asc` | `newest` (default), `price_asc`, `price_desc`, `name` |
| `page`, `limit` | `1`, `20` | Pages |

One product:

```json
{
  "id": 6, "sku": "milk-32-1l", "name": "Sut 3.2%", "brand": "Musaffo", "size": "1 L",
  "price": 14990, "oldPrice": null, "unit": "pc", "imageUrl": null, "stock": 60, "isActive": true,
  "categoryId": 2,
  "category": { "id": 2, "slug": "dairy", "nameUz": "Sut mahsulotlari", "nameRu": "Молочные продукты", "nameEn": "Dairy" }
}
```

- `unit` is `pc` (price per piece) or `kg` (price per kilogram).
- If `oldPrice` is set and bigger than `price`, show it crossed out.
- If `stock` is 0, disable "Add to cart".
- One product: `GET /products/:id` or `GET /products/sku/:sku`.

### 3. Cart

The cart lives in the app (local storage on web, local DB or state on mobile). The server only sees it when the order is placed. Before checkout, reload the products to show fresh prices and stock.

### 4. Customer account (sign-up and sign-in)

Customers can make an account with a password. The token they get is a **customer token**: it opens only the `/account/...` routes, never the admin ones.

| Call | What it does |
|---|---|
| `POST /account/register` | Sign-up. Body: `fullName`, `phone`, `password` (8+ characters), optional `email`, `address`. **409** if the phone is taken. |
| `POST /account/login` | Sign-in with `phone` and `password`. **401** wrong phone or password, **429** after 5 wrong tries (wait 15 min). |
| `GET /account/me` | My profile. |
| `PATCH /account/me` | Change name, phone, email or address. |
| `PATCH /account/password` | `currentPassword`, `newPassword`. |
| `GET /account/orders` | My orders, newest first, with items. |
| `POST /account/orders` | Place an order as me: same body as `POST /orders` without `customerId`. |

`register` and `login` both return:

```json
{
  "accessToken": "eyJhbGciOi...",
  "expiresIn": "7d",
  "customer": { "id": 5, "fullName": "Aziz Karimov", "phone": "+998901234567", "email": null, "address": "Toshkent" }
}
```

Save `accessToken` on the device and send `Authorization: Bearer <token>` on the `/account` calls. On **401**, delete it and show the sign-in page. In Swagger: press **Authorize** and paste it under **customer**.

### 4b. Guest checkout (no account)

`POST /customers`

```json
{ "fullName": "Aziz Karimov", "phone": "+998901234567", "email": "aziz@example.com", "address": "Toshkent, Chilonzor 5-kvartal, 12-uy" }
```

Still works for buying without an account. Returns the customer with its `id`. Save the `id` on the device. Such a customer has no password, so this phone cannot later be used for `/account/register`. `email` and `address` are optional. A phone that is already registered returns **409**.

### 5. Place an order

`POST /orders`

```json
{
  "customerId": 1,
  "items": [
    { "productId": 6, "quantity": 2 },
    { "productId": 15, "quantity": 1 }
  ],
  "deliveryAddress": "Toshkent, Chilonzor 5-kvartal, 12-uy",
  "note": "Call before coming"
}
```

- The server counts the prices and total itself. Do not send prices.
- If `deliveryAddress` is empty, the customer's saved address is used.
- **409** if a product does not have enough stock. The message says which one.
- Returns the order: `id`, `status: "new"`, `total`, `items` (each with `productName`, `price`, `quantity`, `lineTotal`). Show it as the receipt.

Order statuses: `new` → `confirmed` → `delivering` → `delivered`, or `cancelled`.

> Signed-in customers get their past orders from `GET /account/orders`. For guest orders keep the order responses on the device.

---

## Admin panel

### Sign in

`POST /auth/login`

```json
{ "username": "admin", "password": "..." }
```

```json
{
  "accessToken": "eyJhbGciOi...",
  "expiresIn": "7d",
  "admin": { "id": 1, "username": "admin", "fullName": "Super admin", "role": "super_admin", "isActive": true }
}
```

Save `accessToken` and send it on every admin call:

```
Authorization: Bearer eyJhbGciOi...
```

On **401**, delete the token and show the sign-in page. Use `admin.role` to show or hide menu items.

| Role | Menu |
|---|---|
| `super_admin` | Everything + Admins |
| `admin` | Dashboard, Categories, Products, Customers, Orders |
| `manager` | Dashboard, Orders, Customers (view), stock changes |

### Admin calls

| Screen | Calls |
|---|---|
| Home | `GET /admin/dashboard?days=30&lowStock=10` |
| Categories | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` |
| Products | `GET /products?includeInactive=true`, `POST /products`, `PATCH /products/:id`, `PATCH /products/:id/stock` (`{ "delta": 10 }` or `-3`), `DELETE /products/:id` |
| Customers | `GET /customers?search=`, `GET /customers/:id`, `GET /customers/:id/orders`, `PATCH /customers/:id`, `DELETE /customers/:id` |
| Orders | `GET /orders?status=new`, `GET /orders/:id`, `PATCH /orders/:id/status` (`{ "status": "confirmed" }`), `PATCH /orders/:id` (address, note), `DELETE /orders/:id` |
| Admins | `GET /admin/admins`, `POST /admin/admins`, `PATCH /admin/admins/:id`, `DELETE /admin/admins/:id` |
| Profile | `GET /auth/me`, `PATCH /auth/password` |

Dashboard answer:

```json
{
  "totals": { "products": 26, "activeProducts": 26, "categories": 8, "customers": 12, "orders": 40 },
  "revenue": { "delivered": 1250000, "pending": 380000, "today": 95000, "thisMonth": 2100000, "averageOrder": 36500 },
  "ordersByStatus": [ { "status": "new", "count": 3 }, { "status": "confirmed", "count": 2 } ],
  "salesByDay": [ { "date": "2026-12-16", "orders": 5, "revenue": 180000 } ],
  "topProducts": [ { "productId": 6, "name": "Sut 3.2%", "quantity": 42, "revenue": 629580 } ],
  "lowStock": [ { "id": 20, "sku": "halva-sunflower-350", "name": "Kungaboqar holvasi", "stock": 3 } ],
  "recentOrders": [ { "id": 40, "status": "new", "total": 44970, "customer": { "fullName": "Aziz Karimov" } } ]
}
```

---

### Telegram messages about new orders

Every new order (`POST /orders` and `POST /account/orders`) is sent to the admins' Telegram: number, goods, total in somoni, customer, address and note. Set-up, on the computer that runs the API:

1. Make a bot with **@BotFather** and put its token in `backend/.env` as `TELEGRAM_BOT_TOKEN`.
2. Each admin writes any message to the bot (or add the bot to the admins' group and write there).
3. In Swagger call `GET /admin/notifications/telegram`: `chats` lists the chat ids.
4. Put them in `.env` as `TELEGRAM_CHAT_IDS=111111,-100222222` and restart the API.
5. `POST /admin/notifications/telegram/test` sends a test message.

If Telegram cannot be reached the order is still placed; the error is only logged.

---

## Code examples

### Flutter (Dio)

```dart
import 'package:dio/dio.dart';

final api = Dio(BaseOptions(baseUrl: 'https://<railway-domain>'));

// Admin token, if signed in
String? token;
void setupAuth() {
  api.interceptors.add(InterceptorsWrapper(
    onRequest: (o, h) {
      if (token != null) o.headers['Authorization'] = 'Bearer $token';
      h.next(o);
    },
    onError: (e, h) {
      if (e.response?.statusCode == 401) token = null; // go to sign-in
      h.next(e);
    },
  ));
}

Future<List<dynamic>> loadProducts({String? category, String? search, int page = 1}) async {
  final res = await api.get('/products', queryParameters: {
    if (category != null) 'category': category,
    if (search != null && search.isNotEmpty) 'search': search,
    'page': page,
    'limit': 20,
  });
  return res.data['data'] as List;
}

Future<Map<String, dynamic>> placeOrder(int customerId, Map<int, int> cart, String address) async {
  try {
    final res = await api.post('/orders', data: {
      'customerId': customerId,
      'items': cart.entries.map((e) => {'productId': e.key, 'quantity': e.value}).toList(),
      'deliveryAddress': address,
    });
    return res.data;
  } on DioException catch (e) {
    final msg = e.response?.data?['message'];
    throw Exception(msg is List ? msg.join('\n') : msg ?? 'Network error');
  }
}
```

### Web (TypeScript, fetch)

```ts
const BASE = 'https://<railway-domain>';
let token: string | null = localStorage.getItem('token');

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json();
  if (!res.ok) {
    if (res.status === 401) { token = null; localStorage.removeItem('token'); }
    throw new Error(Array.isArray(body.message) ? body.message.join('\n') : body.message);
  }
  return body;
}

// Shop
const products = await api<{ data: any[]; meta: any }>('/products?category=dairy&sort=price_asc');

// Admin
const { accessToken } = await api<{ accessToken: string }>('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ username: 'admin', password: '...' }),
});
token = accessToken;
localStorage.setItem('token', accessToken);
const stats = await api('/admin/dashboard?days=30');
```

### Generate a typed client from openapi.json

- **TypeScript:** `npx openapi-typescript openapi.json -o src/api/schema.d.ts`
- **Dart / Flutter:** `npx @openapitools/openapi-generator-cli generate -i openapi.json -g dart-dio -o korzinka_api`

`openapi.json` in this repo matches the code in the same commit. After changing the API, run the server and save `<base URL>/docs/json` over it.
