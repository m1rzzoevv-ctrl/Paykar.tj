# Admin panel (Flutter)

Owner: **Abdullo** · branch `Admin-Abdullo`

One Flutter app for shop staff that runs **in the browser, on Android and on iOS**. It talks only to the backend API, and all of its API code (models, enums, calls) is generated from the backend's Swagger file: see [API code from Swagger](#api-code-from-swagger). The interface is in Tajik.

## Pages

| Page | What it does | Who sees it |
|---|---|---|
| Sign-in | Username + password → `POST /auth/login`. The token is saved, so the app stays signed in | everyone |
| Асосӣ (Dashboard) | Totals, revenue, sales chart (7/30/90 days), orders by status, top products, low stock, latest orders | everyone |
| Фармоишҳо (Orders) | Filter by status; order page with customer, items, total; status buttons `new → confirmed → delivering → delivered` or cancel; edit address/note of new orders; delete new/cancelled orders; **new order** for a customer (search or add the customer, pick products and quantities, address, note) | everyone (delete: not manager) |
| Маҳсулот (Products) | Search, category filter, hidden products too; add/edit/delete; stock +/- | everyone (manager: stock only) |
| Категорияҳо (Categories) | Add/edit/delete (only empty ones) | super_admin, admin |
| Мизоҷон (Customers) | Search; add a customer; customer page with their orders; edit/delete (only without orders) | everyone (edit: not manager) |
| Админҳо (Admins) | Add, change role/password, block, delete | super_admin |
| Профил (Profile) | Who I am; server address, API version and database state (`GET /`, `GET /health`); change my password, sign out | everyone |

The menu is built from `admin.role`. When the server answers 401 (token expired, admin blocked), the app goes back to the sign-in page.

Wide screens get a side menu; phones get a drawer and full-screen forms.

## Run

Needs Flutter 3.47+ and a running backend (see [../backend/README.md](../backend/README.md)).

```bash
cd admin
flutter pub get

flutter run -d chrome          # in the browser
flutter run -d emulator-5554   # Android emulator (any device id from `flutter devices`)
```

The server address is on the sign-in page (tap **Сервер: ...**) and is remembered. Defaults:

| Where the app runs | Default address |
|---|---|
| Browser, iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` (the computer the emulator runs on) |
| A real phone | type the computer's Wi-Fi address, e.g. `http://192.168.1.10:3000` (shown by `backend/start.bat`) |

To build with another default, add `--dart-define=API_URL=https://your-api.up.railway.app`.

## Build

```bash
flutter build web --release --dart-define=API_URL=https://your-api.up.railway.app   # → build/web, any static hosting
flutter build apk --release --dart-define=API_URL=https://your-api.up.railway.app   # → build/app/outputs/flutter-apk/app-release.apk
flutter build ios --release --dart-define=API_URL=https://your-api.up.railway.app   # on a Mac
```

If the website is on another domain, add it to the backend's `CORS_ORIGINS` (or leave that empty to allow any site).

Plain `http://` is allowed on Android (`usesCleartextTraffic`) and iOS (`NSAllowsArbitraryLoads`) so the app works with a local server. Once the API is on `https://`, these can be removed.

## API code from Swagger

Every model, enum and call the app uses is generated from the backend's Swagger file ([../openapi.json](../openapi.json), the same as `<API address>/docs/json`) into [lib/api/korzinka_api.g.dart](lib/api/korzinka_api.g.dart). Nothing about the API is written by hand, so the app always matches the server:

```dart
final page = await context.api.products.findAll(search: 'sut', inStock: true, sort: ProductSort.name);
await context.api.orders.updateStatus(id, UpdateOrderStatusDto(status: OrderStatus.confirmed));
```

When the API changes:

```bash
cd admin
dart run tool/generate_api.dart                                  # from ../openapi.json (in this repo)
dart run tool/generate_api.dart --url http://localhost:3000/docs/json   # or straight from a running server
flutter analyze                                                  # shows every screen the change touches
```

`flutter test` fails while the generated file is older than `../openapi.json`, so a forgotten run is caught.

The generator is [tool/openapi_codegen.dart](tool/openapi_codegen.dart) (plain Dart, no Java needed). It follows the Swagger file, with these rules where NestJS leaves types out:

| Swagger says | Dart gets |
|---|---|
| `number` | `int` (the API sends whole numbers only; `format: double` makes it `double`) |
| `object`, nullable, with an example (NestJS writes this for `string \| null` and the like) | the example's type: `String`, `int`, `DateTime`. The generator lists each such field when it runs |
| the same enum values in several places | one enum, named after the shortest owner: `AdminRole`, `OrderStatus`, `ProductUnit`, `ProductSort` |
| `ProductsController_findAll` | `api.products.findAll(...)` |

`toJson()` sends every required field and every field the API allows to be null (so `null` clears it, e.g. a product's old price). Other optional fields are left out while they are null: an update changes only what you pass.

## Code

```
lib/
  main.dart            app, theme, sign-in vs. panel
  api/api_client.dart  sends requests: server address, token, errors (ApiException)
  api/korzinka_api.g.dart  GENERATED from Swagger: models, enums, every call
  models.dart          what the screens add on top: labels, role rights, order status rules, PageResult
  session.dart         sign-in, saved token and server address
  widgets.dart         formatting (сомонӣ, dates), paged list, form dialog, tags
  pages/               one file per menu item, plus the new-order page
tool/
  generate_api.dart    run it to regenerate the API code
  openapi_codegen.dart the generator
test/
  app_test.dart        formatting, status rules, roles, sign-in page
  api_code_test.dart   generated code matches openapi.json; generator rules
```

```bash
flutter analyze
flutter test
```
