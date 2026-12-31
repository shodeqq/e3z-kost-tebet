E3Z KOST TEBET — MULTI-PAGE WEBSITE (PASTEL ORANGE MINIMALIST)
==============================================================

Files in this package:
- index.html      : Home page (greeting, minimalist graphic, links to all pages)
- profile.html    : Kost profile, facilities, house rules & nearby Tebet Barat landmarks
- owner.html      : Owner bio, welcome note, tenure & property milestone timeline
- locations.html  : Both branches (Kos 1 & Kos 2), comparison table, Maps & WhatsApp
- explorer.html   : Interactive 3D & 2D room explorer (auto-loads Three.js r128 only here)
- styles.css      : Shared pastel orange soft minimalist styling for all 5 pages
- data.js         : THE ONLY FILE YOU EDIT (founding years, owner info, prices, statuses)
- site.js         : Shared navigation bar, footer & page rendering logic
- explorer.js     : 3D Three.js + 2D SVG floor plan engine

How to use locally:
1. Extract this zip into a folder on your computer.
2. Double-click index.html to preview the full site in Chrome or Edge.
3. Click Home, Profile, Owner, Locations, and 3D Explorer in the top navigation bar.

How to update your data:
- Open data.js in VS Code or Notepad (ignore all other files!).
- Replace `establishedYear: null`, `openedYear: null`, owner bio, and room prices/statuses.
- Set `showDraftBanner: false` when finalized.

How to upload to GitHub:
1. Open your GitHub repository root folder.
2. Click "Add file" -> "Upload files".
3. Drag ALL 9 files above (index.html, profile.html, owner.html, locations.html,
   explorer.html, styles.css, data.js, site.js, explorer.js) into the root folder.
   Keep all filenames lowercase and do NOT put them inside a subfolder.
4. Click "Commit changes", wait 1-3 minutes, and hard-refresh (Ctrl + Shift + R).
