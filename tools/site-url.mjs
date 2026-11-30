// The public URL of the site on Cloudflare Pages. Set this once after the
// first deploy if Cloudflare gave the project a different subdomain, or a
// custom domain is added. The GitHub Pages redirect pages point here.
// It can also be overridden per run with the SITE_URL environment variable.
export const PROJECT_NAME = "grimoire-kit";
export const SITE_URL = process.env.SITE_URL || `https://${PROJECT_NAME}.pages.dev`;
