# Admin panel (Flutter)

Owner: **Abdullo** · branch `Admin-Abdullo`

One Flutter app for shop staff that runs **in the browser, on Android and on iOS**. It talks only to the backend API, and all of its API code (models, enums, calls) is generated from the backend's Swagger file: see [API code from Swagger](#api-code-from-swagger). The interface is in Tajik.

## Pages

| Page | What it does | Who sees it |
|---|---|---|
| Sign-in | Username + password → `POST /auth/login`. The token is saved, so the app stays signed in | everyone |
| Асосӣ (Home) | Hello, how many orders wait, and the two buttons people start here (new order, new customer). Then what to do now: new orders, orders to pack, orders on the way, products running out, each tile named like the order's status badge. Then revenue, sales chart (7/30/90 days), latest orders, best sellers. An empty shop shows its first step instead | everyone |
| Фармоишҳо (Orders) | A tab per status with a line that says what to do; the button for the next step is on each order, and new and confirmed orders say how long they have waited. An order opens as a till receipt with its steps `new → confirmed → delivering → delivered` or cancel; edit address/note of new orders; delete new/cancelled ones; new order for a customer who phones | everyone (delete: not manager) |
| Маҳсулот (Products) | Each product as the shop's product card (picture, category, «−%» when on sale, price), with its stock under it. Search, category chips, hidden products too; add/edit with a live preview; stock in/out | everyone (manager: stock only) |
| Мизоҷон (Customers) | Search; add a customer; customer page with their orders; edit/delete (only without orders) | everyone (edit: not manager) |
| Ҳисобот (Report) | Every sale of a period counted (today, yesterday, 7 days, this month, last month, or chosen days): sales, units, average order, buyers; what is paid and what is still on the way; each day, product and category; every order of the period, tap to open. Cancelled orders are listed, not counted | everyone |
| Категорияҳо (Categories) | Departments in shop order, with the colour they have in the shop; add/edit/delete (only empty ones) | super_admin, admin |
| Кормандон (Staff) | Accounts: add, change role/password, block, delete; each role says what it may do | super_admin |
| Профил (Profile) | Who I am; new orders in my Telegram (connect the bot, test message, stop); change my password; server state (`GET /`, `GET /health`); sign out | everyone (Telegram: super_admin) |

The menu is built from `admin.role`. The number of new orders is refreshed every minute and shown in the menu. When the server answers 401 (token expired, account blocked), the app goes back to the sign-in page.

Wide screens get a menu on the left; phones get buttons at the bottom and full-screen forms.

## Design

The panel uses the shop's atlas look ([../DESIGN.md](../DESIGN.md), [../web/src/shop/shop.css](../web/src/shop/shop.css)): indigo plates with an edge of atlas silk, saffron for the one next step, magenta for offers and counts, emerald for done; white plates with a 2px ring on a pale silk ground; pill buttons and chips. The atlas cloth is drawn by the same seeded pattern as the shop's `/atlas.svg` (`AtlasPainter`), only on edges and behind the sign-in plate. It is all in [lib/theme.dart](lib/theme.dart). Department colours are the shop's `DEPT_COLORS`, so a category has the same colour in both. If the shop changes them, change them there too.

Fonts (OFL, in `assets/fonts`): Golos Text for reading; Montserrat for titles and prices, in place of the shop's Unbounded, which has no Tajik letters (ӣ ӯ ҳ қ ғ ҷ). Both are variable fonts; `Shop.title` sets Montserrat's weight on its `wght` axis, because the file's own default is Thin.

New Year ([lib/festive.dart](lib/festive.dart)): from 1 December to 20 January snow falls over the pages and the sign-in cloth, lights hang from the atlas edges, snow lies on the home poster and the greeting says «Соли нав муборак». It switches itself off after 20 January. Snow takes no taps, stops when the device asks for reduced motion, and the ❄ button by «Баромадан» turns it off (remembered).

Writing rules: short plain Tajik, every page says in one line what it is for, a button names what it does, an empty list says what to do next. Server errors are English; [lib/api/api_client.dart](lib/api/api_client.dart) turns the known ones into Tajik (`inTajik`). Add a line there when the backend gets a new message.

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
flutter build web --release --no-web-resources-cdn --dart-define=API_URL=https://your-api.up.railway.app   # → build/web, any static hosting
flutter build apk --release --dart-define=API_URL=https://your-api.up.railway.app   # → build/app/outputs/flutter-apk/app-release.apk
flutter build ios --release --dart-define=API_URL=https://your-api.up.railway.app   # on a Mac
```

`--no-web-resources-cdn` serves Flutter's engine (about 6 MB, cached after the first visit) from your own hosting. Without it the browser fetches it from Google's servers, which can take 20 seconds on a slow connection.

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
  main.dart            app, sign-in vs. panel
  festive.dart         New Year weeks: snow, lights, snow on the poster
  theme.dart           the shop's colours, shapes, fonts, atlas edge and logo
  api/api_client.dart  sends requests: server address, token, errors (ApiException) in Tajik
  api/korzinka_api.g.dart  GENERATED from Swagger: models, enums, every call
  models.dart          what the screens add on top: labels, role rights, order status rules, PageResult
  departments.dart     category colours and icons
  nav.dart             which page is open, its filter, order counts
  session.dart         sign-in, saved token and server address
  widgets.dart         formatting (сомонӣ, dates, waiting time), page frame, plates, chips, paged list, form dialog
  pages/               one file per menu item, plus the new-order page
tool/
  generate_api.dart    run it to regenerate the API code
  openapi_codegen.dart the generator
test/
  app_test.dart        formatting, codes, Tajik errors, status rules, roles, sign-in page
  telegram_card_test.dart  connecting Telegram on the profile page
  api_code_test.dart   generated code matches openapi.json; generator rules
```

```bash
flutter analyze
flutter test
```
