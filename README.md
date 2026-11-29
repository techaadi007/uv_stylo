# UV STYLO WHOLESALE

A responsive wholesale accessories catalog with a direct WhatsApp order flow and a secure, shared owner studio.

## Open the catalog

Open `index.html` on the hosted site. The catalog reads its shared products, categories and store settings from Supabase; it uses the bundled catalog as a fallback when the cloud is temporarily unavailable. Cart and buyer details remain in the visitor's browser.

## Owner studio

Open `admin.html` on the same website host. On first use, choose **Create the owner account**, enter `uvstylowholesale@gmail.com`, and set a fresh password directly in the form. Confirm the account from the owner's email, return to `admin.html`, and sign in. Do not reuse passwords that were shared in chat.

The owner studio can edit products, prices, stock, MOQ, product images, collections, cover photos, business details, social links, logo and hero fallback images. Saved changes publish to the shared catalog so customers see them after refreshing. Photo uploads use the `uv-stylo-media` public-read bucket; only the authenticated owner email can upload or change catalog data.

## Supabase

- Project: `uv-stylo-wholesale` (`qyxtuwqximarkylzugsx`, region `ap-south-1`)
- Table: `public.catalog_state` (one `main` row for categories, products and settings)
- RLS: catalog is public to read; writes are restricted in the database to the authenticated `uvstylowholesale@gmail.com` JWT email.
- Browser code contains only publishable and public anon keys; no service-role key is used.
- Schema migration: `supabase/migrations/20261129120000_catalog_state.sql`

If email confirmation redirects to a blank page, the account is still confirmed on Supabase. Return to the hosted `admin.html` page and sign in. You can update allowed redirect URLs in the Supabase Auth URL Configuration later if desired.

## Local backup

The owner studio can export and import a JSON backup. The backup is an offline copy; Supabase is the shared live source of truth.
