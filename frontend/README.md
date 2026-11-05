# React + Vite


This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Kakao Maps Services

Set your Kakao JavaScript key locally in `frontend/.env.local` (do not commit this file):

```text
VITE_KAKAO_MAP_KEY=your_kakao_javascript_key
```

Register the frontend's local development and deployed domains in the Kakao Developers app settings. A JavaScript key is visible in the browser by design, so restrict its allowed domains and never use a REST API key here.

`src/services/kakaoMapService.js` loads the Maps SDK with the `services` library on demand and exports:

- `searchPlacesByKeyword(keyword)`: resolves to places in the shape `{ id, placeName, address, lat, lng }`, or an empty list if there are no matches. Coordinates are numbers; road address is preferred when available.
- `getAddressFromCoords(lat, lng)`: resolves to the road-address text, falling back to the parcel address when needed.

Both functions return promises and reject with an error if the SDK, key, coordinates, or request is invalid. Call `getAddressFromCoords` with GPS latitude and longitude to retrieve the address string.

## Balanced public-transit meeting points

The room's **공평한 장소 계산하기** action sends each participant's origin coordinates to the backend. The backend checks ODsay transit times to nearby candidate stations in Seoul and ranks them by the difference between the longest and shortest member travel time, then by average travel time. The ODsay key stays server-side: configure `ODSAY_API_KEY` in the backend environment (and Render service environment for deployment). Set `VITE_API_URL` in the frontend environment to the backend base URL; local development defaults to `http://localhost:8080`.

Each participant must register an origin using the location button before calculating. Do not use a fallback/default coordinate as a participant origin. ODsay usage limits apply because each calculation requests routes for every participant and candidate station.

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

