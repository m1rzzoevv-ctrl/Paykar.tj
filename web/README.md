# Shop website: Paykar.tj

Owner: **Rajabali** · branch `Web-Rajabali`

The customer shop as a 3D supermarket you walk through: shelves built from the catalog, a basket, search, a store map, a till that places a real order, and a receipt. Languages: Uzbek, Russian, English.

Stack: Vite + TypeScript + three.js. No UI framework.

## Run it

You need Node 22+ and the backend from [../backend](../backend) running (by default on `http://localhost:3000`).

```bash
cd web
npm install
cp .env.example .env      # set VITE_API_URL if the API is not on localhost:3000
npm run dev               # http://localhost:5173
```

Build for hosting: `npm run build` → static files in `web/dist/`. `VITE_API_URL` is read at build time, so set it to the deployed API address before building. If the server sets `CORS_ORIGINS`, the site's address must be in that list.

`npm run typecheck` checks the types.

Prices: the API stores whole UZS; the site shows them in Tajik somoni, dividing by `VITE_UZS_PER_SOMONI` (default 1150). Set it to `1` if the API stores somoni. The receipt shows 14% VAT included in the total.

## What it calls

Only the public shop routes from [../API_GUIDE.md](../API_GUIDE.md), section **Shop app**:

| When | Call |
|---|---|
| Start, and "Reload the catalog" in the menu | `GET /categories`, `GET /products?sort=name` (all pages, 100 at a time) |
| First payment with a new phone | `POST /customers` |
| Paying at the till | `POST /orders` (prices and total are counted by the server) |

The basket, the saved customer and past receipts are kept in `localStorage` (keys starting with `paykar.`).

## How the store is built

The floor plan is made from the catalog every time it loads ([src/world/layout.ts](src/world/layout.ts)):

- Fruit and vegetable categories go on wooden produce tables by the entrance.
- Dairy, meat and frozen categories go into chillers along the back wall.
- Every other category gets shelf faces in the aisles; bigger categories get more shelf.
- Tills are at the front left, the entrance at the front right.

Packs, price tags, signs and posters are drawn on canvases ([src/world/textures.ts](src/world/textures.ts)); the pack shape (box, carton, bottle, bag, bread, fruit, meat tray) is chosen from the category and the size text. If a product has `imageUrl`, that picture is put on the front of the pack.

## Controls

| Action | Keyboard and mouse | Phone |
|---|---|---|
| Walk / run | W A S D or arrows, Shift | Stick at bottom left |
| Look | Mouse (click the store to capture it) | Drag the screen |
| Put in basket | Click or E | Tap the product, or the round button |
| Put back | Right click or Q | "Put back" button |
| Basket · Search · Map | B · F · M | Buttons at the top |
| Leave / take the trolley | T | — |
| Pay | Enter at the tills | "Till: pay" button |
| Menu | Esc | ☰ |

## Files

```
src/
  main.ts, app.ts     start-up, game loop, input, panels, routes
  api.ts              backend calls and types
  store.ts            catalog, basket, settings, saved customer and orders
  i18n.ts             texts in uz / ru / en, money format
  sound.ts            synthesised sounds
  world/              3D: layout, scene, player, path finding, 2D map
  ui/                 HUD, basket, search, map, menu, till, receipt, title screen
  style.css
```

## Known limits

- Customers have no sign-in. A phone number registered on another device gets a 409 at the till, because the public API cannot look a customer up by phone. On the same device the saved customer is reused.
- The order quantity is a whole number, so goods sold by weight are taken in whole kilograms.
