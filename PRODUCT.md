# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Shoppers in Tajikistan (and Uzbek/Russian speakers) who open the site to buy everyday groceries. They walk a 3D copy of the supermarket, put goods in a basket and pay at the till. Inferred from the code and the repo; the owner delegated these decisions ("decide yourself").

## Product Purpose

Paykar.tj is a grocery shop you walk through: the shelves are built from the live catalog, the basket keeps its contents between visits, and paying at the till places a real order on the shop server. Success means a visitor finds what they want, sees the price clearly and gets to the till.

## Positioning

Not a product grid: the store itself is the interface. Aisles, departments, shelf tags, the till and the printed receipt are the navigation.

## Operating Context

Desktop (keyboard + mouse: WASD, E, Q, B, F, M) and phones (stick, tap to take). Prices in Tajik somoni. Winter store with Tajik goods, a street outside, a till lane.

## Capabilities and Constraints

- React overlays over a three.js scene (`web/src/ui`, `web/src/world`).
- Languages: Tajik (default), Uzbek, Russian, English; plural forms per language.
- Catalog, customer sign-up and orders come from the backend API; the basket, customer and receipts live in localStorage.
- Demo payment: no money is taken.

## Brand Commitments

Name "Paykar.tj". No other binding assets confirmed; the owner allowed a full visual redesign.

## Evidence on Hand

Real catalog and sample products from the backend seed. No testimonials, no real photos of goods (packs are drawn in code).

## Product Principles

1. The store is the interface; overlays serve it and step back.
2. Price and "where is it" are always one glance away.
3. Works with a thumb as well as with a keyboard.
4. Tajik first, every string translated.

## Accessibility & Inclusion

Keyboard operable panels, focus rings, reduced-motion support, screen-reader labels.
