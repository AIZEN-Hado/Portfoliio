# Yashsingh Chauhan, portfolio

AI engineer. LLM agents, retrieval, fine-tuning and the backends that carry them. Live at [yashsinghchauhan.fizzmoth.dev](https://yashsinghchauhan.fizzmoth.dev/).

## Live projects

- [PolicyPilot AI (sign-in)](https://policypilot.fizzmoth.dev/)
- [Fisherman](https://fisherman.fizzmoth.dev/)
- [AthenaAero](https://athenaaero.fizzmoth.dev/)
- [Everything](https://everything.fizzmoth.dev/)

## What the site is

One long page that scrolls freely, in this order: introduction, work, skills, about, contact. One figure runs through it: a single body of about 1,200 dots that reshapes itself into whatever is being read. It starts as loose dust around the portrait and gathers into six small drawings beside the project index, then becomes each project in turn: a policy document, a fish and hook, radar range rings, phones in a mesh, a load balancer, a form. The four skill groups are a network, a database, a browser and a cloud; the about section is a dial; the end of the page is a paper plane.

Nothing pins, snaps or holds the scroll.

## How it is built

Plain HTML, CSS and JavaScript. No framework, no bundler, no build step.

| File | Role |
| --- | --- |
| `index.html` | The page and all copy |
| `css/site.css` | Tokens, fonts, nav, shared components |
| `css/home.css` | Home page layout and type |
| `css/docs.css` | Layout for the per-project docs in `docs/` |
| `js/scene.js` | The figure: shapes, matching, springs, drawing |
| `js/ambience.js` | The background: what time, season and festival it is, and the sky |
| `js/weather.js` | The background: snow, lights, fireworks and every object |
| `js/portrait.js` | The portrait, made of grains |
| `js/main.js` | Measures the page, decides what is being read, case toggles, skills map |
| `fonts/` | Bricolage Grotesque and Newsreader, self-hosted variable fonts |

### How the figure works

- **Stops.** Each `[data-stop="shape"]` in `index.html` names the shape the figure takes while that part of the page is read. The `.slot` inside it is empty space in the layout; the figure measures it and scales itself to fit, so it adapts to any screen. On wide screens the slot is `position: sticky` inside its own section, so the drawing stays level with the text. On phones it sits above the text.
- **Reshaping.** Every dot has a place in every shape. Dots move in runs of six, each matched to the nearest run of the next shape, so lines bend into lines. Each dot is on a critically damped spring, so changing direction half-way just redirects it, and the figure always ends as a whole shape wherever scrolling stops.
- **Position.** While a section is read, the drawing's canvas sits inside that section's own space, so the browser scrolls the two together and they cannot drift apart. A second, screen-wide canvas is used only for the flight to the next section; the two show the same picture while they change over, so nothing blinks.
- **Pointing.** Hovering or focusing a project in the index, a skill group, or a project under the skills shows its drawing straight away. Scrolling lets go. The dots nearest the cursor light up.
- **Colour.** Cobalt marks what each project is about (the clause, the hook, the fused track, the payment). Dots turn paper-coloured over the blue contact section.
- **Speed.** Both painters (`js/scene.js` and `js/weather.js`) run in Web Workers on `OffscreenCanvas`, so scrolling never waits for them. Browsers without that run the same code on the page. Nothing is drawn while it is off screen. A phone's address bar sliding in and out does not count as a resize.
- **Reduced motion.** With reduced motion on, shapes swap without animation and nothing moves by itself.

### The background

`js/ambience.js` works out the visitor's moment and `js/weather.js` draws it. Only the background changes.

- **Time of day.** The sky moves through morning, afternoon, evening and night by the visitor's clock, with sunrise and sunset shifted by season. Night has stars and the moon in its real phase.
- **Night.** From 19:30 to 05:12 the whole site goes dark, docs included: `:root[data-night]` in `css/site.css` swaps the colours, and the drawings swap theirs with it. A few lines in each page's `<head>` decide it before the first paint, so a page never flashes white. If you change the hours, change them there and in `partOf` in `js/ambience.js`.
- **Season.** Winter has falling snow, a snowman and pines, and northern lights after dark. Spring has blossom, tulips and butterflies; summer sunflowers and fireflies; fall maples and leaves. The half of the world comes from the browser's time zone, so nobody is asked for a location.
- **Festivals.** Each has its own objects on the ground, at the foot of the introduction and along the top of the blue section, and its own sky: fairy lights, fireworks, kites, Santa's sleigh. `FESTIVALS` in `js/ambience.js` holds the days and the sky; `SCENES` in `js/weather.js`, under the same id, holds the objects. To drop a festival, delete its line.
- **Dates.** Festivals set by the moon have a date a year in `MOON`, filled in up to 2031; a missing year simply shows the season. Eid can move a day with the sighting of the moon, so its window is a day wider on both sides.
- **Clouds.** Outlined clouds drift behind the introduction all year, with tumbling petals in spring.
- **Reduced motion.** With reduced motion on, the background is a still picture.
- **Trying it out.** Add `?festival=diwali&time=night` or `?season=fall&time=evening` to the address.

### Adding or removing a project

1. Add or remove its `<li class="proj" data-stop="...">` in `index.html`, its row in `#index`, and its button in `#skrail`.
2. Draw its shape in `SHAPES` in `js/scene.js` and list it in `PROJECTS`. The index grid is laid out for six, so change `6 / gridCols` if the count changes.
3. Update `data-used` on the skill buttons. The numbers are project positions on the page, starting at 0.

## The portrait

`js/portrait.js` draws the photo out of grains: up to 2.4 million places are tried and the ones that fall on him are drawn, each in the photo's own colour. They spiral in when the page opens (on a phone, once most of the picture is on the screen), then the result is kept as one picture, with a little dust drifting off the shoulders. It runs in a worker on WebGL 2; without that, the photo is simply shown.

`assets/portrait.webp` is a cut-out, 1000 x 1250. Its transparency says how thickly the grains lie: solid on the face, thinning out over the shoulders and toward the bottom, where he meets the ground. To change the photo, replace the file with another cut-out made the same way, and update `OUTLINE` in `js/scene.js`, which keeps the loose dots off his face. `assets/icon-*.png` are the browser-tab and home-screen icons, cut from the same photo, and `assets/og.png` is the picture shown when the link is shared.

## The grid

Every section is two equal columns with the same gap, so both edges of both columns line up from top to bottom. `--gap`, `--lead` (space above a heading) and `--foot` in `css/home.css` set the spacing for all of them.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Docs

Longer write-ups live in `docs/`.

## Going live

Every push to `main` updates the site. Cloudflare serves [yashsinghchauhan.fizzmoth.dev](https://yashsinghchauhan.fizzmoth.dev/) with the settings in `wrangler.jsonc`, and Vercel serves a copy at portfoliio-jet.vercel.app. Files listed in `.assetsignore` stay in the repo and are not put on the Cloudflare site.
