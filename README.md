# Black Box Toolbox 2.1

Run `npm install` and `npm run dev` on branch `bbtbv2`.

Color Tracker: color families are initialized from the real catalog RGB values, then editable and saved locally. Select swatches and move them to a family, or drag a swatch on desktop. Complete-only filters all enabled regions. Checked matrix cells use the catalog color. Clipboard JSON includes families.

Status Mix and Decay Timers use localStorage and clipboard JSON only. Cloud and GitHub actions are removed. Old personal JSON backups are excluded from this archive; remove them from your working tree if still present. The suspended inventory source remains. Supabase dependency/client remains dormant for future development.

Validation: catalog classification tested with Node; browser/build testing still required.
