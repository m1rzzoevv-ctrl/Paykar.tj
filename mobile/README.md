# Shop mobile app: Paykar.tj 3D

Owner: **Abubakr** · branch `Mobile-Abubakr`

The same 3D supermarket as the website in [../web](../web), as a Flutter app: walk the winter store, take goods off the shelves into the trolley, find things with search and the store map, pay at the till and get a receipt. Uzbek, Russian and English. Prices are shown in somoni, like the website.

It is a port of the website's code, file for file:

| Website (`web/src`) | App (`lib`) |
|---|---|
| `world/layout.ts`, `path.ts`, `player.ts` | `world/layout.dart`, `path.dart`, `player.dart` |
| `world/world.ts`, `decor.ts`, `outside.ts`, `shoppers.ts`, `util.ts` | `world/world.dart`, `decor.dart`, `outside.dart`, `shoppers.dart`, `util.dart` |
| `world/textures.ts` (canvas drawings) | `world/textures.dart` (dart:ui drawings) |
| `world/map2d.ts` | `world/map2d.dart` |
| `engine.ts` | `app.dart` |
| `store.ts`, `api.ts`, `i18n.ts` | `store.dart`, `api.dart`, `i18n.dart` |
| `ui/*.tsx` | `ui/hud.dart`, `panels.dart`, `checkout.dart`, `title.dart`, `kit.dart`, `icons.dart` |

3D: [three_js](https://pub.dev/packages/three_js), a Dart port of three.js (the website uses three.js), so the scene is built the same way. Font: Rubik (`assets/fonts`, SIL Open Font License).

When the website changes, port the same change here.

## Run

Needs Flutter 3.35+ and the backend from [../backend](../backend) (or its tunnel / Railway address).

```bash
cd mobile
flutter pub get
flutter run --dart-define=API_URL=https://your-api-address
```

Without `API_URL` the app uses `http://10.0.2.2:3000` on the Android emulator and `http://localhost:3000` elsewhere. The address can also be changed in the app: **Menu → Server address** (or on the error screen). A real phone cannot reach `localhost`: use `backend/tunnel.bat` or Railway.

`--dart-define=UZS_PER_SOMONI=1150` sets the price rate (default 1150, the same as the website; `1` if the API stores somoni).

## Controls (phone)

| | |
|---|---|
| Walk | stick at the bottom left (push it all the way to run) |
| Look | drag anywhere else |
| Take a product | tap it, or aim the dot at it and press the round basket button |
| Put back | "Put back" button next to it |
| Basket · Search · Menu | buttons at the top right; the minimap opens the store map |
| Pay | walk to the tills and tap "Till: pay", or Basket → Pay now |

With a keyboard: W A S D / arrows, Shift, E, Q, T (trolley), B, F, M, Enter, Esc, like the website.

## Not done yet

- Sounds and the New Year song: the website synthesises them in the browser; the app gives a short vibration instead.
- The website lights the store with a soft environment map; the app uses an extra ambient light.
