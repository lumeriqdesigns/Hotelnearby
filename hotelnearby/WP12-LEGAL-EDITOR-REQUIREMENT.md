# WP12 requirement: Provider Terms in the legal editor

The admin legal editor at `/admin/legal` must include a **Provider terms** section in the Terms document workflow. The editor must make it possible for an admin to draft, preview, version and publish provider-specific terms that cover, in plain language:

1. **Payments:** subscription prices, billing frequency, payment authorisation and when a charge is due.
2. **Refunds:** whether fees are refundable, any exceptions and how a provider requests a review.
3. **Listing accuracy:** the provider's responsibility for truthful property details, photos, amenities, prices, contact details and timely updates.
4. **Lapsed subscriptions:** grace periods, when listings are paused or hidden, what happens to provider access and how access can be restored after payment.

The public `/terms` page must render the currently published Terms document from `legal_documents`; the admin editor must not publish a separate hardcoded copy. Publishing a new version must leave the previous version available to admins for audit history and ensure only one row per `doc_type` is marked current.

This is an editor/content requirement, not permission to invent refund promises or final legal wording. The actual terms must be supplied or approved by the Hotelnearby owner and reviewed by a qualified legal professional before launch.
