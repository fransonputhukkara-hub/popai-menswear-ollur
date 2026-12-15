# Popai Menswear Ollur

The five storefront pages and /admin/ use a Node function at /api/cms and a private Vercel Blob store. The homepage contains campaign and category links. WhatsApp handles enquiries.

## Owner setup

1. In Vercel, connect a private Blob store with BLOB_READ_WRITE_TOKEN. Configure a unique random POPAI_SETUP_CODE in production only. Keep both values outside the repository.
2. Open /admin/ on production. Enter the setup code once and choose a separate password of at least 12 characters. The editor requires the environment variable to stay configured. An existing account blocks repeat setup.
3. Sign in with the password. Save edits as drafts, preview, then publish. Settings can recover the previous publication as a new draft or change the owner password.

## Maintenance

Use npm test with Node 22 or newer. Tests use in-memory fixtures. For development with Vercel CLI, use a separate private store and setup code. Never reuse production credentials for local testing.

The initial catalogue is in lib/seed.js. After the first save, private storage holds the storefront content and replaces those defaults. Published data, one previous version and the pending draft share a single versioned document. Keep the same production store connected during redeployments. Uploaded images have immutable names and remain in storage after removal from the catalogue. Back up storage and review usage periodically.

## Phase 1 operations

The owner can publish. Staff can save product and category drafts, upload images and preview. Staff access is off until the owner creates a separate staff password in Settings. After an upgrade, sign in again with the existing password. Use Settings to create and securely store a recovery key before enabling the optional time-based authenticator. Resetting access consumes the key and clears staff and authenticator settings. Generate a fresh recovery key after changing the owner password.

Products accept up to eight images, an optional unique SKU, regular and offer prices, and up to 60 colour/size combinations. A tracked product with no available units is sold out. Stock is maintained by the shop. Enquiry clicks never reduce inventory. Dashboard stock alerts cover one through three units. The shop lookbook uses styles marked In lookbook and falls back to products with Instagram posts. Use Homepage to set the announcement. Keep the field empty to hide the bar.

For bulk edits, use the CSV template in Products. Use UTF-8 and preserve IDs to update existing styles. New items require a unique SKU, an existing category and an image path from Media. Review the resulting draft before publishing. The catalogue is limited to 500 styles or 1 MB of JSON, whichever comes first.

Production uses a sensitive CRON_SECRET for /api/backup. The daily schedule starts in the 21:00 UTC hour. Snapshots retain published content and the draft across 30 rotating day slots, plus one replaceable manual snapshot. Backups are in the same private store as production. They contain photo references, not image copies or login credentials. Keep separate originals and download the catalogue JSON periodically. Restore into a draft and check every referenced photo before publishing. Deleted products are retained for the last 30 removals. The editor shows the last 50 content actions.

The public PWA uses network-first navigation with an offline explanation. Neither customer data nor admin/API responses are placed in the offline cache.

## Phase 2 shopping flow

Published product pages live at /product/{id}. Changing a product name preserves the URL. Legacy /shop/?item={id} links redirect in the browser. The product function renders public metadata and embeds only the visible catalogue. Draft previews request data with the editor session, use a separate bag and cannot open an order link.

The shop saves active filters and sorting in the address. Stock, size and colour checks apply together to one variant. Prices sort by the actual selling price, with unpriced styles last. Add general sizes as comma-separated labels or use the variant rows for quantity checks. An empty size list lets the shopper type a request. A missing price means the store must quote it.

The local bag groups items by style, colour and size, with a limit of 40 lines and 99 units per line. Public POST /api/order checks the published catalogue again and prepares a WhatsApp message. It creates no order record, reserves no units, collects no payment and sends no messages. Customer notes are appended in the browser. Store staff must confirm the order and maintain stock. Use npm test before deployment.

## Homepage motion and editorial sections

Homepage settings control the animated hero, the three Style notes images and their category links, the fit guide and the visit heading. The visit section uses the existing Store details. A visitor can pause the motion locally. Reduced-motion preferences turn off the automatic movement. The animation uses layered movement of the original model photo and wordmark. The three new editorial images illustrate styling ideas. They are separate from the product catalogue.

The Storefront image motion setting under Homepage controls the hero, category photos, second banner, editorial looks, fit illustration and customer-facing product imagery. New CMS photos receive the same effect. Motion is suspended for offscreen images, background tabs and zoomed product photos. Pausing on any page persists in that browser. Reduced motion disables automatic animation.
