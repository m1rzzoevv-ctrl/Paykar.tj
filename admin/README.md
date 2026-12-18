# Admin panel (Flutter)

Owner: **Abdullo** · branch `Admin-Abdullo`

One Flutter app for shop staff that runs **in the browser, on Android and on iOS**. It talks only to the backend API (see [../API_GUIDE.md](../API_GUIDE.md), section **Admin panel**). The interface is in Tajik.

## Pages

| Page | What it does | Who sees it |
|---|---|---|
| Sign-in | Username + password → `POST /auth/login`. The token is saved, so the app stays signed in | everyone |
| Асосӣ (Dashboard) | Totals, revenue, sales chart (7/30/90 days), orders by status, top products, low stock, latest orders | everyone |
| Фармоишҳо (Orders) | Filter by status; order page with customer, items, total; status buttons `new → confirmed → delivering → delivered` or cancel; edit address/note of new orders; delete new/cancelled orders | everyone (delete: not manager) |
| Маҳсулот (Products) | Search, category filter, hidden products too; add/edit/delete; stock +/- | everyone (manager: stock only) |
| Категорияҳо (Categories) | Add/edit/delete (only empty ones) | super_admin, admin |
| Мизоҷон (Customers) | Search; customer page with their orders; edit/delete (only without orders) | everyone (edit: not manager) |
| Админҳо (Admins) | Add, change role/password, block, delete | super_admin |
| Профил (Profile) | Who I am, change my password, sign out | everyone |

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

## Code

```
lib/
  main.dart            app, theme, sign-in vs. panel
  api.dart             HTTP client: base URL, token, errors (ApiException)
  models.dart          Admin, Category, Product, Customer, Order, Dashboard; roles and status rules
  session.dart         sign-in, saved token and server address
  widgets.dart         formatting (сўм, dates), paged list, form dialog, tags
  pages/               one file per menu item
test/app_test.dart     formatting, status rules, roles, sign-in page
```

```bash
flutter analyze
flutter test
```
