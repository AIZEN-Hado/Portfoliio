# Yashsingh Chauhan, portfolio

AI engineer. LLM agents, retrieval, fine-tuning and the backends that carry them. Live at [yashsinghchauhan.fizzmoth.dev](https://yashsinghchauhan.fizzmoth.dev/).

## Live projects

- [PolicyPilot AI (sign-in)](https://policypilot.fizzmoth.dev/)
- [Fisherman](https://fisherman.fizzmoth.dev/)
- [AthenaAero](https://athenaaero.fizzmoth.dev/)
- [Everything](https://everything.fizzmoth.dev/)

## What the site is

One long, dark page made of light. A single cloud of points opens as a living eclipse, then breaks up and drifts into each project in turn: a drone, a fish, stacked layers, papers, a form, a rupee coin. It ends as a portrait and a galaxy. The page moves in the same frame as the light, at whatever speed you scroll.

## How it is built

Plain HTML, CSS and JavaScript with raw WebGL2. No framework, no bundler, no build step.

| File | Role |
| --- | --- |
| `index.html` | The page, all copy and the page styles |
| `js/light.js` | The points of light: shapes, crossings, glow, speed |
| `media/` | Project pictures and clips, and the photo the portrait is made from (`face.png`) |
| `fonts/` | Archivo for the page; Bricolage Grotesque and Newsreader for the docs |
| `css/` | Styles for the write-ups in `docs/` |
| `assets/` | Icons, the picture shown when the link is shared, and the resume |

- **Where a shape stands.** Each `.obj` in `index.html` is empty space in the layout. The shape fits itself to that space, so moving the element moves the shape.
- **Scrolling.** `glide()` in `js/light.js` moves the page and `go.v` holds its speed. The faster it goes, the more the light trails, streaks and loosens. With animation off or reduced motion on, the browser scrolls as usual.
- **Weaker devices.** The page draws fewer points when frames run slow.
- **Reduced motion.** With reduced motion on, or after "Turn animation off", the shapes stand still.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Docs

Longer write-ups live in `docs/`.

## Going live

Every push to `main` updates the site. Cloudflare serves [yashsinghchauhan.fizzmoth.dev](https://yashsinghchauhan.fizzmoth.dev/) with the settings in `wrangler.jsonc`. Files listed in `.assetsignore` stay in the repo and are not put on the Cloudflare site.
