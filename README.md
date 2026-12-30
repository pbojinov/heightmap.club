# Heightmap

A little landscape, made from noise. Open [Heightmap](https://heightmap.petarbojinov.com/) to explore a fresh cloud-like terrain on every visit.

Choose **Clouds**, **Dunes**, or **Ridges**, then use **New landscape** to generate another. Switch between the shaded surface and wireframe, drag to orbit, pinch or scroll to zoom, and reset the view with the arrow button. With the canvas focused, arrow keys rotate and `+` / `-` zoom.

## How it works

A seeded, layered value-noise generator creates a grayscale height field in the browser. Domain warping gives clouds their soft contours; dunes and ridges use different transformations of the field. Bright values become high points in a 129 × 129 vertex mesh, with a thin contour grid and height-based colors. The thumbnail shows the field used for the current landscape, alongside its seed.

The scene renders only when something changes. It uses indexed buffer geometry, caps device pixel ratio at 2, and disposes old geometry and materials when generating a new landscape. Everything runs locally in the browser, with no uploads or external texture requests. Three.js and OrbitControls are served with the application.

The original image-based experiment remains in `js/index.js` and `assets/` for reference; those files are not included in the current build.

## Local development and verification

Use Node 24 LTS.

```sh
npm ci
npm test
npm run build
python3 -m http.server 4174 --bind 127.0.0.1 --directory dist
```

Generator tests check reproducibility, variation between seeds and presets, bounded finite heights, smooth neighboring samples, and settled edges. Browser checks cover the preset and view controls, regeneration, mobile layouts, touch cancellation, orbit/reset, and rendering on demand.

## Cloudflare static deployment

The `dist/` folder contains only public browser assets. Deploy to the existing Cloudflare Worker `heightmap`, with custom domain `https://heightmap.petarbojinov.com`:

```sh
npx wrangler deploy --dry-run
npx wrangler deploy
```

Custom domains remain managed in the Cloudflare dashboard so deployments do not replace their settings. Build output versions the changed CSS and scripts by content hash so existing browsers receive updates after a reload.

## Embed

```html
<iframe
  src="https://heightmap.petarbojinov.com/"
  title="Interactive procedural landscape"
  loading="lazy"
  style="width: 100%; height: 640px; border: 0;"
  allow="fullscreen"
></iframe>
```

The UI condenses at shorter embed heights. Touch gestures stay with the canvas: touch start/move listeners are non-passive, native scrolling is cancelled while interacting with the model, and overscroll is disabled inside the demo. Add a normal link for readers who prefer a separate tab.

## Original experiments and references

- [Original CodeSandbox with orbit controls](https://codesandbox.io/s/modest-tharp-4oihk)
- [Original static CodePen](https://codepen.io/pbojinov/pen/NwexpM)
- [Three.js](https://threejs.org/)
- [Height map tutorial](http://danni-three.blogspot.com/2013/09/threejs-heightmaps.html)
