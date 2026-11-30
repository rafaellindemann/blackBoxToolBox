# Black Box Toolbox 2.0

Run `npm ci`, then `npm run dev`. Production: `npm run build`.
Optional Supabase: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.
Theme: src/styles/theme.css. The SVG navbar logo uses the accent token; the standalone favicon uses the same hex value.
Tek Tools combines the three existing calculators. Old calculator and imprint routes redirect. Estoque source remains but is not routed.
Timers use absolute deadlines and a new localStorage key. Sound requires an active browser/audio permission; background/closed-tab alarms are not guaranteed.
Color Tracker supports native fullscreen and a CSS fallback, with larger touch cells and species selection in fullscreen.
No migration of legacy saves was attempted. Existing local storage keys for other tools remain unchanged.
Build and physical device testing pending: npm dependencies were not available in the offline cache.
