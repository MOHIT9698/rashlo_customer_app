# Store customer and shop workflow

The store tabs are client-side UI and workflow additions. The existing API in this project only exposes `/shops/mine/orders` and order detail/status operations. The following shop endpoints are the API contract expected by the new screens and must be implemented by the backend before the workflow is production-ready:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/shops/mine` | Return the authenticated owner's shop, or `data: null` when none exists. |
| POST | `/shops/mine/verification-request` | Create a shop or submit a complete revision for admin review. |
| PATCH | `/shops/mine/availability` | Update `open_now` and/or `is_active`. |

`GET /shops/mine` should return an envelope whose `data` includes `id`, `name`, `full_address`, `latitude`, `longitude`, `phone_number`, `delivery_radius_km`, `open_now`, `categories_served`, `is_active`, `verified`, `verification_status`, `rejection_reason`, `images`, and `owner_profile_image`.

The verification request payload contains the shop fields requested in the product brief, plus `images` (array of image URLs) and `owner_profile_image` (URL or null). The current project does not include `expo-image-picker` or an upload endpoint, so the UI accepts image URLs as a temporary integration path. Replace this with authenticated multipart uploads (shop gallery and owner avatar) and store server-generated URLs before production.

## Required backend protections

- Resolve the owner from the authenticated token only; never accept an owner/user ID from the client payload.
- Enforce one shop per owner (or explicitly define multi-shop behavior) with a database uniqueness constraint and transactional create/update.
- A store can receive/list/manage orders only when its shop exists, is admin-approved, active, and open according to business rules. Enforce this in order creation/assignment and every store order endpoint; a client-side tab guard is not a security boundary.
- Keep a pending revision separate from the approved live shop profile, or retain a versioned snapshot. Do not expose unapproved address, radius, categories, or images to customers.
- Record verification status, reviewer, timestamps, rejection reason, and immutable audit history. A new edit should become pending without silently erasing the last approved snapshot.
- Validate coordinates/radius/categories/phone server-side. Verify image MIME type, size, ownership and storage permissions; use private upload URLs where appropriate and signed/public delivery URLs as intended.
- Scope customer/order queries by the authenticated shop ID. Return only customers who have ordered from that shop; do not expose customer lists across stores.
- Use database transactions for shop request updates and order mutations; use idempotency for retries where possible. Never trust totals, customer identity, order status, or shop ownership sent by the client.
- Return `403` for permission denial and `401` for invalid/expired authentication. The API client was adjusted so an ordinary `403` no longer destroys the user's saved session.
