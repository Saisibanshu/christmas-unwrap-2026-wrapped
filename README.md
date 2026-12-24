# Christmas Unwrap + 2026 Wrapped

A tiny festive card site by FrontierX. Pure frontend, no backend, no sign-up.

## What it does

**Christmas Unwrap** — Enter a recipient name, your name, and a message. You get a personal link with the card encoded in it (`#c=...`). Send it on WhatsApp; the recipient opens a sealed gift, taps to unwrap it, and sees your card, with a "Make yours" loop so they can send their own.

**2026 Wrapped** — Enter your 3 wins of 2026, 1 lesson, and 1 word for 2027. Download a 1080x1350 PNG card for LinkedIn or Instagram, with WhatsApp and LinkedIn caption share buttons.

Nothing is stored anywhere. The card lives in the link.

## Run it

Open `index.html` in a browser, or serve the folder with any static host:

```bash
npx serve .
```

## Deploy

Static site, deploys as-is on Vercel, Netlify, or GitHub Pages. Card links are built from whatever domain the page is served on, so they work automatically on the deployed domain.

## Structure

- `index.html` — the whole app (markup, styles, and script in one file)

Built December 2026 for the Christmas and New Year window.
