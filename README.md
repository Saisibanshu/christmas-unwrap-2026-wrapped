# 2026 Wrapped

Your year in one card. A tiny year-end card site. Pure frontend, no backend, no sign-up.

## What it does

**2026 Wrapped** — Enter your 3 wins of 2026, 1 lesson, and 1 word for 2027. Download a 1080x1350 PNG card for LinkedIn or Instagram, with WhatsApp and LinkedIn caption share buttons.

**Insta Wrapped** — Type a public Instagram username and get a 6-slide story: your numbers, a computed Persona (Main Character, Lurker Legend, Ghost Poster...), an Aura score, a 2027 prediction, and a 1080x1920 share card. If Instagram blocks the public fetch, a 10-second manual mode takes over. No password, nothing stored.

**New Year Gift Card** — Enter a recipient name, your name, and a message. You get a personal link with the card encoded in it (`#c=...`). Send it on WhatsApp; the recipient opens a sealed gift, taps to unwrap it, and sees your card, with a "Make yours" loop so they can send their own.

Nothing is stored anywhere. The card lives in the link.

## Run it

Open `index.html` in a browser, or serve the folder with any static host:

```bash
npx serve .
```

## Deploy

Static site, deploys as-is on GitHub Pages, Cloudflare Pages, Vercel, or Netlify. Card links are built from whatever domain the page is served on, so they work automatically on the deployed domain.

## Structure

- `index.html` — the whole app (markup, styles, and script in one file)

Built December 2026 for the year-end window.
