# Help Myself — Static Landing Page & Privacy Policy

This folder contains the self-contained static website for **Help Myself** (`com.sagormajomder.helpmyself`):

- `index.html` — Public app landing page (features, privacy-first architecture, FAQ, and links to Privacy Policy & Data Deletion)
- `privacy.html` — Privacy Policy, Google API Services User Data Policy (Limited Use) disclosure, and Data Deletion guide (`#data-deletion`)
- `styles.css` — Responsive light/dark stylesheet matching the Help Myself app palette
- `assets/` — Copied app icon, favicon, and onboarding illustrations

## Deploying

You can host the contents of `landing-page/` on any static host (GitHub Pages, Cloudflare Pages, Vercel, Netlify, etc.) with zero build step.

### URLs to paste into Google Cloud Console & Play Console
Once deployed to your domain (e.g. `https://yourdomain.com`):

- **Google Auth Platform -> Branding -> Application home page:** `https://yourdomain.com/`
- **Google Auth Platform -> Branding -> Application privacy policy link:** `https://yourdomain.com/privacy.html`
- **Google Auth Platform -> Branding -> Authorized domains:** `yourdomain.com`
- **Google Play Console -> App content -> Privacy policy:** `https://yourdomain.com/privacy.html`
- **Google Play Console -> App content -> Data safety (Delete account URL):** `https://yourdomain.com/privacy.html#data-deletion`
