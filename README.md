# Popai Menswear Ollur

The five storefront pages and /admin/ use a Node function at /api/cms and a private Vercel Blob store. The homepage contains campaign and category links. WhatsApp handles enquiries.

## Owner setup

1. In Vercel, connect a private Blob store with BLOB_READ_WRITE_TOKEN. Configure a unique random POPAI_SETUP_CODE in production only. Keep both values outside the repository.
2. Open /admin/ on production. Enter the setup code once and choose a separate password of at least 12 characters. The editor requires the environment variable to stay configured. An existing account blocks repeat setup.
3. Sign in with the password. Save edits as drafts, preview, then publish. Settings can recover the previous publication as a new draft or change the owner password.

## Maintenance

Use npm test with Node 22 or newer. Tests use in-memory fixtures. For development with Vercel CLI, use a separate private store and setup code. Never reuse production credentials for local testing.

The initial catalogue is in lib/seed.js. After the first save, private storage holds the storefront content and replaces those defaults. Published data, one previous version and the pending draft share a single versioned document. Keep the same production store connected during redeployments. Uploaded images have immutable names and remain in storage after removal from the catalogue. Back up storage and review usage periodically.
