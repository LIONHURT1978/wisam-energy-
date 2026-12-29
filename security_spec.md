# WISAM ENERGY AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: No collection path is readable or writable unless explicitly matched and verified.
2. **PII Isolation**: User documents (`/users/{userId}`) contain email addresses and roles; only the document owner or a verified admin can read them.
3. **No Self-Assigned Admin Roles**: Users creating their profile may only assign `role: 'viewer'` or `role: 'researcher'`; elevated roles (`super_admin`, `system_admin`, `provider_manager`) can only be assigned by a verified admin.
4. **Master Gate Sync**: Subcollection records (`/datasets/{datasetId}/records/{recordId}`) verify parent `/datasets/{datasetId}` exists and belongs to the requester or an admin.
5. **Immutable Identity & Timestamps**: `ownerId`, `actorUid`, `createdAt` cannot be modified after creation; `createdAt`/`updatedAt` must match `request.time` on write.
6. **Verified Email Gate**: All mutations require `request.auth.token.email_verified == true`.
7. **Admin Email Bootstrapping**: `iipswisam@gmail.com` is recognized as admin ONLY when `request.auth.token.email_verified == true`.
8. **Query Scoping**: Every `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid || isAdmin()` (or `actorUid`), preventing client-side-only filtering assumptions.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read on `/users/{uid}` or `/datasets`.
2. User registering `/users/attacker` with `role: "super_admin"`.
3. User updating own `/users/{uid}` to escalate `role` from `"viewer"` to `"system_admin"`.
4. User reading another user's `/users/{otherUid}` (PII email leak).
5. Spoofed unverified token claiming `email: "iipswisam@gmail.com"` with `email_verified: false`.
6. Dataset creation with mismatched `ownerId` (`otherUid` instead of `request.auth.uid`).
7. Shadow update injecting undeclared field `isVerified: true` on `/datasets/{datasetId}`.
8. Resource poisoning with a 1.5KB document ID on `/experiments/{junkId}`.
9. Orphaned consumption record created under a non-existent `/datasets/missing_id/records/r1`.
10. Modifying immutable `createdAt` or `ownerId` on an existing `/research_projects/{projectId}`.
11. Modifying or deleting an immutable `/audit_logs/{logId}` entry as a non-admin.
12. Unscoped list query trying to read another user's `/datasets` or `/experiments`.
