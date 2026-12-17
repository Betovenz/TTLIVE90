# TTLIVE90 — Interactive TikTok Live Scene & Control Studio

Real-time TikTok Live interactive overlay, scene renderer, and Electron control panel powered by `tiktok-live-connector` and WebSockets.

## Features

- **Live Event Integration:** Connects to TikTok Live streams via `tiktok-live-connector` to react to gifts, comments, and viewer events in real time.
- **WebSocket Control Server:** Node.js WebSocket server (`server/index.js`) synchronizing live state between the control panel and OBS/browser scenes.
- **Customizable Themes & Scenes:** Supports multiple interactive themes, sound effects, and Electron desktop packaging.

## Tech Stack

- **Runtime:** Node.js (ES Modules) & Electron
- **Live Connector:** `tiktok-live-connector`, `ws`
- **Media:** `ffmpeg-static`

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` and configure your settings:

```bash
cp .env.example .env
```

3. Start the server or Electron app:

```bash
npm start
# or
npm run app
```
