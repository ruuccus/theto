# Theto landing page

Waitlist page for Theto, an AI tutor that draws with you.
Live at https://theto-tutor.netlify.app

Plain HTML, CSS and JavaScript. There is no build step.

- `site/`: everything that gets published
- `tools/render-sky.mjs`: renders the sky image
- `netlify.toml`: tells Netlify to publish `site/`

## Preview

    python3 -m http.server 4173 --bind 127.0.0.1 --directory site

Then open http://localhost:4173. The waitlist form does not send anything in preview.

## Publish

    netlify deploy --prod --dir site --no-build

## Notes

- Sign-ups are stored by Netlify Forms under the form name `waitlist`.
- The film, its poster, the biology lesson, internships page and sign-in all
  load from or link to https://theto.joelr2.chatgpt.site, so that site must stay online.

## Render the sky again (macOS)

    node tools/render-sky.mjs 2400 sky.bmp
    sips -s format jpeg -s formatOptions 78 sky.bmp --out site/sky.jpg
