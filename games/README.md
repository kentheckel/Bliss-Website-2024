# Arcade unlock

The Games folder is a discoverable Easter egg. Trash → Passwords → passwords.txt
reveals `touchgrass`. Entering it unlocks the Games folder for the current tab via
sessionStorage. This public puzzle is separate from the server-side admin and
deck password; it does not protect private data.

`access.js` supplies the shared note, password check, and gate markup.
`js/arcade-access.js` connects the desktop and phone experiences. `guard.js` runs
before the four original game pages and returns locked visitors to `/?app=games&game=…`.
After unlocking, only an allowlisted game path can be resumed. The Games folder
has a Lock games control. If adding another game, include the two head scripts
and add its path to `access.js` as well as the desktop/phone game lists.

Stoplight Town is public, with no arcade password: /stoplight goes straight to it, and it
installs to a home screen through its `manifest.webmanifest`. The Games folder itself
stays locked. Do not add the two head scripts to it.

Stoplight Town (`stoplight-town/`) is a self-contained page: `index.html`, one CSS
file and one JS file, with Three.js r128 from cdnjs. Progress saves in the browser.
Real addresses are looked up with Nominatim (Photon as backup). Streets, buildings
and house numbers come from OpenFreeMap vector tiles, with Overpass servers as backup.
None of these need a key. Keep the map credit line visible while a real street is open.
Its daily leaderboard is built but off; allow the game key
`stoplight-town` in `asfc_game_scores`, then set `STOPLIGHT_BOARD` to `true` in its
`index.html`.

Odd Atlas also has a public direct link at /games/odd-atlas/. Players can sign in there to sync their binder.
