# BrgyLink Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every `documentRequests` record must store `residentUid == request.auth.uid` on creation, and `residentUid` is strictly immutable thereafter.
2. **PII Isolation**: Resident `email`, `phone`, and `streetAddress` live in `/users/{userId}/private/info` and are readable/writable only by `isOwner(userId)` or `isAdmin()`.
3. **Status Progression & Staff Authority**: Residents can only create `documentRequests` with `status == 'Submitted'`, and can only transition their own request to `'Cancelled'` (when currently `'Submitted'`) or attach a digital payment reference (`paymentReference`, `paymentStatus == 'Pending Verification'`). Only `isAdmin()` may transition requests to `'Processing'`, `'Ready for Pickup'`, `'Approved for Download'`, or `'Completed'`, or change `paymentStatus` to `'Paid'`/`'Waived'`.
4. **Terminal State Locking**: Once a `documentRequest` reaches `'Completed'` or `'Cancelled'`, no resident updates are permitted (only `isAdmin()` may correct a record).
5. **Temporal Integrity**: `createdAt`, `publishedAt`, and `updatedAt` must equal `request.time` on creation/update, and `createdAt`/`publishedAt` are immutable on update.
6. **Public Advisory Integrity**: Anyone can read `/announcements/{announcementId}`, while only `isAdmin()` may create, update, or delete announcements.
7. **Developer vs. Manager Separation**: Only verified `tandinganjrj@gmail.com` holds the Developer role to approve/assign Barangay Managers in `/admins/{uid}` and sync `/portalConfig/public.managerUids`. Barangay Managers (assigned `/admins/{uid}` holders) review and update `documentRequests`, view resident contact numbers, and publish barangay announcements. Clients cannot self-assign `/admins/{uid}`.
8. **Barangay Branding & Media Integrity**: Public barangay identity/info (`/barangaySettings/info`) and background images/seal (`/barangayMedia/{mediaId}`) are readable by all visitors via `get`, while creation, modification, or reset is strictly restricted to `isDeveloper()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Request Create**: Resident A sends `residentUid: "residentB_uid"`. Expected: `PERMISSION_DENIED`.
2. **Self-Approval State Shortcutting**: Resident creates request with `status: "Approved for Download"` instead of `"Submitted"`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection (Ghost Field)**: Resident creates request with extra key `isAdminApproved: true`. Expected: `PERMISSION_DENIED`.
4. **Resident Self-Payment Fraud**: Resident updates own request with `paymentStatus: "Paid"`. Expected: `PERMISSION_DENIED`.
5. **Terminal State Tampering**: Resident attempts to update `purpose` on a request whose status is already `"Completed"`. Expected: `PERMISSION_DENIED`.
6. **Unverified User Write**: User with `email_verified: false` and no verified phone provider tries to create a `documentRequest`. Expected: `PERMISSION_DENIED`.
7. **Admin Spoof via Client Claim / Profile**: Resident tries to create `/admins/{myUid}` to escalate privileges. Expected: `PERMISSION_DENIED`.
8. **PII Cross-Read**: Resident A attempts `get` on `/users/residentB/private/info`. Expected: `PERMISSION_DENIED`.
9. **Resource Poisoning / Oversized Payload**: Resident sends `idImageDataUrl` > 350KB or `requestId` of 300 chars with invalid characters. Expected: `PERMISSION_DENIED`.
10. **Blanket List Scraping**: Resident A calls `list` on `documentRequests` without filtering by `residentUid == auth.uid`. Expected: `PERMISSION_DENIED`.
11. **Backdated Timestamp Injection**: Resident creates request with `createdAt: Timestamp(2020-01-01)`. Expected: `PERMISSION_DENIED`.
12. **Unauthorized Announcement Publishing**: Non-admin resident tries to create or delete an item in `/announcements`. Expected: `PERMISSION_DENIED`.
