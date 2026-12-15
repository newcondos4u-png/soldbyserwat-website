# Serwat Ahmed Real Estate website

A static, SEO focused website for Serwat Ahmed, REALTOR, serving residential buyers and sellers across the Greater Toronto Area.

## What's inside

- `docs/` is the live website. GitHub Pages serves this folder.
- `build/build.py` generates every page. All contact details, brokerage and domain live in the `SITE` block at the top.
- `build/communities.py` holds the neighbourhood guide content for 31 GTA communities.
- `docs/assets/js/config.js` holds the form endpoint, email and the MLS proxy URL.
- `mls-proxy/` is a small Cloudflare Worker that keeps the TRREB API token private and serves listings to the site.

## Update details and rebuild

1. Edit `SITE` in `build/build.py` (domain, phone, email, brokerage, social links).
2. Edit `docs/assets/js/config.js` (EMAIL, FORM_ENDPOINT).
3. Run `python3 build/build.py`.
4. Commit and push.

Add a professional headshot at `docs/assets/img/serwat-ahmed.jpg` (portrait, about 1200 x 1500) and it appears on the About page automatically.

## Publish on GitHub Pages with a GoDaddy domain

1. Push this repository to GitHub.
2. Repository Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/docs`.
3. Set `SITE["url"]` to your domain and rebuild. This writes `docs/CNAME`.
4. In GoDaddy DNS: add four A records for `@` pointing to 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153, and a CNAME for `www` pointing to `<your-github-username>.github.io`.
5. Back in Pages settings, enter the custom domain and tick "Enforce HTTPS" once the certificate is issued.
6. Submit `https://yourdomain/sitemap.xml` in Google Search Console and create a Google Business Profile.

## Connecting TRREB listings

1. Create a free Cloudflare account and a new Worker. Paste `mls-proxy/worker.js`.
2. Add the Secret `PROPTX_TOKEN` (your TRREB / PropTx API token) and the variable `ALLOWED_ORIGIN` (your site URL).
3. Paste the Worker URL into `MLS_PROXY_URL` in `docs/assets/js/config.js` and push.
4. Add TRREB's required display disclaimer wording to the footer in `build/build.py`.

Never place the API token in any file inside `docs/`. Everything there is public.
