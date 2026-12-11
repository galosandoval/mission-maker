# Mission Maker

Plan a walking mission by placing waypoints, reviewing the route, and saving the plan in your browser.

## Run live
`https://mission-maker-lime.vercel.app/`

## Run locally

Use Node.js 24 and npm. From a fresh checkout, run:

```sh
npm ci
cp .env.example .env.local
```

Create two dedicated Mapbox public tokens (`pk.…`) for development and production. Grant only the public scopes needed for the map and walking directions, including `styles:read` and `fonts:read` for the map. Restrict the development token to the local app URL (for example, `http://localhost:5173`) and set it as `VITE_MAPBOX_ACCESS_TOKEN` in `.env.local`. Restrict the production token to the deployed app URL and set the same variable in the production build environment. Keep token values out of source control. [Mapbox token guidance](https://docs.mapbox.com/help/dive-deeper/how-to-use-mapbox-securely/#access-tokens)

```sh
npm run dev
```

Open http://localhost:5173 or the URL Vite prints if that port is busy. To try the flow, start a new mission, place two waypoints, review the walking route, and save. Run `npm run lint` for lint checks and `npm run build` to type-check and build.

## Design decisions

- **Keep placing as the guide advances.** A new mission opens in placement mode. Add waypoints in succession, or choose **Done adding** after the first waypoint to browse the map. The guide prompts for route review as soon as two waypoints are available.
- **Keep the map central.** The first implementation used coordinate fields. Map placement made it easier to choose points in context, and the fields stayed available for precise and keyboard entry. The saved list sits beside the map on desktop and opens from **Missions** on mobile to preserve map space.
- **Resume where you left off.** On reload, the map frames the last viewed saved mission. If it has no waypoints, the app uses device location when permission is already granted and a fix is available. The globe is the default, and **Find my location** is available from the map controls.
- **Save explicitly.** Users can try edits before committing them, and switching missions with unsaved changes prompts them to save, discard, or keep editing. A single waypoint is enough to save a new mission, even if routing is unavailable. The trade-off is that users need to save before closing or refreshing the page.

## Assumptions and next steps

Missions are single-user plans stored in the current browser. Waypoints are visited in placement order, and the map and walking directions depend on Mapbox and an internet connection. Use JSON import and export to back up missions or move them between browsers. With more time, I would add an undo action for individual waypoint edits.
