# Offline map phone test (s1)

1. Open the production HTTPS URL ending in `/Friplan/` in a normal browser tab. The Vite dev server does not register the worker. Use a demo trip to test without depending on a live account or trip data.
2. Stay online until the page finishes loading. Open the Lisbon trip and its map. Wait for streets and labels to appear. Note the initial view, then pan to a nearby landmark and take a screenshot at the same zoom.
3. Wait a few seconds for writes to finish. Turn on airplane mode and confirm Wi-Fi is off. Reload the same URL normally. Reopen the same trip and map if needed.
4. Check that the app opens, text renders, and the previously viewed streets and labels appear. Pan back to the landmark at the same zoom and compare with the screenshot. A new zoom level needs different tiles.
5. Turn airplane mode off. Pan to a new area, confirm fresh tiles load, then repeat steps 3 and 4 there.

If the first map was already open during worker installation, repeat once after an online reload to isolate registration timing. Record the phone, browser, URL, zoom and which step failed. Unvisited areas and the route diagram are covered by s2. Browser storage pressure or clearing site data can remove cached views.

Optional remote browser inspection: check the worker scope matches the deployment path. In Cache Storage, verify the shell includes HTML, JS, CSS and the MapLibre worker, fonts contain only requested WOFF2 slices, images contain visited covers and map contains paper.json, planet metadata, glyphs and viewed tiles. Search for a place online and confirm no search, Firebase, Firestore or sign-in requests appear in these caches.
