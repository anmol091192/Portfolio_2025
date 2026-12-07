# Deployment

The site is a static Vite build hosted on Netlify at https://anmolk.dev.

## Netlify

`netlify.toml` holds the build settings:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` (Vite) |
| Publish directory | `dist` |
| Node | 22 (`NODE_VERSION`, matches `.nvmrc`) |

Every push to `main` deploys. Pull requests run CI (`.github/workflows/ci.yml`): lint, unit tests, build, bundle budgets, and the e2e suite in Chromium with and without WebGL, plus a run against a 12-image fixture gallery.

## Environment variables

Set these in Netlify → Site configuration → Environment variables, and in a local `.env` (copy `.env.example`; never commit `.env`):

| Name | Purpose |
| --- | --- |
| `VITE_EMAILJS_SERVICE_ID` | EmailJS service for the contact form |
| `VITE_EMAILJS_TEMPLATE_ID` | EmailJS template |
| `VITE_EMAILJS_PUBLIC_KEY` | EmailJS public key |

Vite only exposes `VITE_`-prefixed variables to the browser. The old `REACT_APP_*` names from the Create React App build are no longer read, so rename them in Netlify. Without these variables the form still works: it offers a pre-filled `mailto:` link instead.

## Before merging to main

```bash
npm run verify            # lint, unit, build, bundle budgets, e2e (all browsers)
npm run test:visual       # screenshot baselines (macOS)
npm run test:lighthouse   # mobile budgets: Performance ≥ 85, Accessibility ≥ 95, SEO 100, LCP < 2.5 s
```

## After a deploy

- Open https://anmolk.dev on a phone and a desktop. Land on the launch pad, scroll to the end and press "Relaunch from Earth".
- Send a test message through the contact form.
- Check the social preview with a link-preview tool. It uses `og-image.jpg`, which must be served at https://anmolk.dev/og-image.jpg.

## Monthly JWST pull requests

`.github/workflows/jwst-monthly.yml` opens a PR when ESA/Webb publishes a suitable Picture of the Month. It needs Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests". Merging the PR deploys the new image like any other change. See the README for how the image is chosen and how to pin one.
