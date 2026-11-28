# Security Specification — POONCH COLLECTIONS

## 1. Data Invariants
1. Public users are strictly read-only and may only read active categories (`isActive == true`), available products (`isAvailable == true`), and `publicSettings`.
2. Public users can never read `adminSettings` or `adminUsers`.
3. Base64 (`data:*`) image strings are rejected in Firestore rules; only static public asset paths or HTTPS URLs are accepted.
4. No product can be created or updated with a non-existent `categoryId` (`exists(/databases/$(database)/documents/categories/$(incoming().categoryId))`).
5. Product `price` must be strictly positive (`> 0`), and `discountPrice`, when present and non-null, must be `>= 0` and strictly less than `price`.
6. Timestamps (`createdAt`, `updatedAt`) are server-enforced (`request.time`), and `createdAt` is immutable on updates.
7. `whatsappNumber` in `publicSettings` must either be empty or match `^[1-9][0-9]{6,14}$` (international format without `+`, spaces, or dashes).
8. Admin privileges require `request.auth != null && request.auth.token.email_verified == true` and verified owner UID / verified owner email / `adminUsers/{uid}` membership.
9. Analytics events (`analytics/{eventId}`) allow public `create` only for strict `whatsapp_click` engagement payloads with server `request.time`; reads, lists, updates, and deletes are restricted (`update` always denied; `get`/`list`/`delete` strictly owner-only).
10. Full customer orders (`orders/{orderId}`) enforce server-side math (`grandTotal == subtotal - discount + deliveryCharges`), bounded line-item arrays, and restrict `get`/`list`/`delete` strictly to the verified owner (PII isolation). Customers can create orders with `orderStatus == 'pending'` and attach `invoicePdfUrl` only by presenting the matching unguessable `accessToken`.
11. Non-PII public tracking (`orderStatuses/{orderId}`) allows exact-ID `get` without exposing phone/address, while `publicInvoices/{accessToken}` requires an unguessable 24+ character token for invoice viewing and forbids public listing.
12. Product reviews (`reviews/{reviewId}`) enforce valid integer ratings `1..5`, bounded `reviewerName` and `comment` strings, server `request.time`, `exists()` check on `products/{productId}`, and restrict updates/deletes to the verified store owner.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated product create (`products/p1`) -> Denied by `isOwner()`.
2. Unauthenticated product delete (`products/p1`) -> Denied by `isOwner()`.
3. Public read of unavailable product (`isAvailable == false`) -> Denied.
4. Public unfiltered `list` on `products` or `orders` -> Denied.
5. Public read of inactive category (`isActive == false`) -> Denied.
6. Public read of `adminSettings/owner` -> Denied.
7. Public list of `adminUsers` or `analytics` -> Denied.
8. Self-assigned escalation (`create` on `adminUsers/{attackerUid}`) -> Denied by `isOwner()`.
9. Unverified email spoofing (`email_verified: false`) -> Denied.
10. Shadow field injection (`{ isVerified: true }`) -> Denied by `hasOnly` / `affectedKeys().hasOnly`.
11. Orphaned product creation (`categoryId: 'missing'`) -> Denied by `exists()`.
12. Base64 image injection (`data:image/png;base64,...`) or client timestamp forgery -> Denied by `!data.imageUrl.matches('^data:.*')` and `request.time`.
