# Mission Maker

A client-side mission planner scaffold built with Vite, React, and TypeScript.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm run lint` to check lint rules and `npm run build` to type-check and build the app.

## Mapbox configuration

The mission workspace uses Mapbox GL JS and reads `VITE_MAPBOX_ACCESS_TOKEN`
at build time.

1. Create a dedicated Mapbox public token with only the public scopes required
   by the map, such as `styles:read` and `fonts:read`.
2. Set URL restrictions for the actual origin used by the app. Use a development
   token restricted to `http://localhost:5173` and a separate token restricted
   to the deployed app URL.
3. Copy `.env.example` to `.env.local` and set `VITE_MAPBOX_ACCESS_TOKEN`
   to the development token. Set the deployment token in the build environment.

Vite exposes `VITE_` values in the browser bundle. Use only a dedicated public
token beginning with `pk.` in this variable. Keep secret tokens out of client
configuration and source control.

After setting the token, restart Vite, open the configured local URL, and check
that the map loads and responds to pan and zoom. Repeat on the deployed URL
after building with the deployment token.

[Mapbox access token guidance](https://docs.mapbox.com/help/dive-deeper/how-to-use-mapbox-securely/#access-tokens)

## Assumptions

The planner will run without a backend. Saved missions will live in the current
browser using local storage.

## With more time

Mission JSON import and export would let users back up and transfer their plans
between browsers.
