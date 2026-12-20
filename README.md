# QuickPOS — Supermarket POS Starter

Responsive React + TypeScript + Vite prototype for a supermarket point-of-sale workflow.

## Included in this Phase 01 starter
- Responsive light-theme dashboard
- Mobile navigation and desktop sidebar
- POS screen with demo product catalogue
- Barcode field (manual barcode entry works with Enter or Add item)
- Product search, cart quantity controls, discount and totals
- Demo checkout state and browser Print / Save as PDF action
- Products and inventory sample tables

## Run locally

1. Install Node.js 20 LTS or newer.
2. In this folder run:

   ```bash
   npm install
   npm run dev
   ```

3. Open the local URL printed by Vite.

## Important prototype limitations
- Demo products and sales are held in browser memory; refreshing resets the demo.
- Camera barcode scanning is not connected yet.
- Checkout does not process real payments or persist a sale.
- No Supabase credentials or database schema are configured yet.
- Dashboard figures are illustrative sample data, not real sales.

## Next phase
Connect Supabase Auth + PostgreSQL, define product/sale/stock tables, add atomic checkout RPC, then implement camera scanning and durable invoice history.


## QuickPOS offline/PWA update

- Installable PWA manifest and app icon are included.
- A service worker caches the app shell and same-origin assets for repeat visits while offline.
- Online/offline status is shown in the top bar.
- Product catalogue and completed sales are saved in this browser's local storage.
- Completing a sale records a local sales entry and reduces local stock.
- PDF invoice download remains available.

### Important: phone/laptop shared data
This build works offline on each device, but local browser data is device-specific. Automatic phone-to-laptop cloud synchronization is **not enabled yet**. To enable it safely, create a Supabase project and configure its URL and public anon/publishable key, then add authenticated sync with conflict handling. Do not put a Supabase service-role key in the browser app.

### Run locally
```bash
npm install
npm run dev
```

For PWA installation and service-worker offline caching, deploy the production build over HTTPS. The Vite development server is useful for testing but is not the final installable deployment.
