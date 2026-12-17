# Arcadia Online

**Live demo:** [arcadia-online.pages.dev](https://arcadia-online.pages.dev/)

![Arcadia Online title screen](docs/preview.png)

A small, fictional sci-fi lobby you can open in a browser. Players wander an isometric hall, queue at glowing server pods, and get grouped into matches. A **New matchmaking update** toggle shortens the queue and sends some of them to a far region, where their ping turns red and the latency trace spikes.

It is a visual for a developer blog post about releasing a change. There is no game backend, no telemetry, and no feature-flag SDK. Nothing on screen is real operational data.

The persistent label reads: **Fictional simulation. Not real game or LaunchDarkly data.**

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (default [http://127.0.0.1:4318](http://127.0.0.1:4318)).

## Production build

```bash
npm run build
npm run preview
```

`npm run build` typechecks, then writes a static site to `dist/`. Asset URLs are relative, so the same folder can be hosted at a domain root or a project subpath.

### Vercel

Import the project and leave the defaults (Vite, output directory `dist`). No environment variables are required.

### GitHub Pages

Publish the contents of `dist/`. Because the base path is `./`, the build works from a project site such as `https://<user>.github.io/<repo>/` as well as from a user site.

## What you can do

- Read the **Briefing** bubble on the title screen. It types itself out once; click it to show the full text right away, or press × to hide it for the rest of the session. It never blocks **Enter lobby**.
- **Enter lobby** on the title screen (click, Enter, or Space).
- Choose **US Central (Dallas)**, **EU West (London)**, or **APAC (Tokyo)** in the server panel, or press `1`, `2`, `3`. Clicking a server pod selects it too.
- **Find match** (`F` or Enter) sends a squad to the selected server. The queue readout drops when the squad leaves, then refills one player at a time.
- **New matchmaking update** (`M`) shrinks the queue. Some players peel off to a distant region, their badges turn red, and the player-ping trace climbs. Turn it off and in-flight misroutes come back.
- Click the wordmark, or press Escape, to return to the title. You can go back and forth as often as you like.

The server list keeps its own ping (the hall’s view of each region). **Player ping** is what the people in the queue actually get. With the update on, those two numbers diverge.

## Stack

[Phaser 3](https://phaser.io/) (3.90), TypeScript, and Vite. The canvas resizes with the window: a side-by-side lobby and server panel on wide screens, stacked on narrow ones.

## Asset credits

- Title key art (`public/hero.webp`) is original commissioned art for Arcadia Online: the character, the ARCADIA ONLINE wordmark, and the lobby set. It is cropped for the title screen and encoded as WebP.
- Lobby characters, server pods, flags, and interface chrome are drawn in-engine at startup. No third-party sprite sheets.
- Display type is [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) and UI type is [Rajdhani](https://fonts.google.com/specimen/Rajdhani), both under the SIL Open Font License, shipped via Fontsource.
- Phaser is MIT licensed.
