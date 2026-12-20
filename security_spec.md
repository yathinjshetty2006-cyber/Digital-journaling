# Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **Default-Deny Catch-All**: All unspecified Firestore paths must unconditionally deny read and write access (`allow read, write: if false;`).
2. **Master Gate & Relational Sync**: A `JournalEntry` (`/users/{userId}/entries/{entryId}`), `JournalTemplate` (`/users/{userId}/templates/{templateId}`), or `MoodCheckIn` (`/users/{userId}/moodCheckIns/{checkInId}`) cannot be accessed (`get`, `create`, `update`, `delete`) unless the parent `/users/{userId}` document exists and its `uid` matches `request.auth.uid`.
3. **Verified Identity Enforcement**: All write operations (`create`, `update`, `delete`) require an authenticated Google user with `request.auth.token.email_verified == true` and `request.auth.uid == userId`.
4. **Strict Schema & Shadow Field Rejection**: Every `create` and `update` must pass entity validation helpers (`isValidUserProfile`, `isValidJournalEntry`, `isValidJournalTemplate`, `isValidMoodCheckIn`) enforcing `hasAll` and `hasOnly` key allowlists. Any unexpected "ghost" field (e.g., `isAdmin`, `isVerified`) is rejected.
5. **PII Isolation**: `/users/{userId}` stores zero PII (`email`, `phone`, `address` are forbidden keys) and is strictly readable only by `isOwner(userId)`.
6. **Path Variable & Volumetric Hardening**: All target path IDs (`userId`, `entryId`, `templateId`, `checkInId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128` on single-document operations (`get`, `create`, `update`, `delete`). Every string and list has explicit upper-bound `.size()` limits (`content <= 20000`, `summary <= 2000`, `moodTags <= 20`, `fields <= 50`, `note <= 160`).
7. **Temporal & Immutable Field Integrity**: `createdAt` and `updatedAt` must equal `request.time` on `create`. On `update`, `id`, `userId`, and `createdAt` are strictly immutable, and `updatedAt` must equal `request.time`.
8. **System-Generated Field Protection & Action-Based Updates**: Updates must use explicit `affectedKeys().hasOnly(...)` action branches. AI-generated fields (`sentiment`, `moodTags`, `summary`) cannot be modified via client updates after creation.
9. **Secure List Queries (Query Enforcer)**: `allow list` on `entries`, `templates`, `moodCheckIns`, and `memberships` must enforce `isOwner(userId) && resource.data.userId == request.auth.uid` without `get()`/`exists()` calls.
10. **Admin-Only Merchant Payment Config**: `/appConfig/membership` allows `get` (non-PII checkout display info) with `allow list: if false`, and restricts `create`/`update` strictly to the verified admin (`request.auth.token.email == 'yathinjshetty2006@gmail.com' && request.auth.token.email_verified == true`), enforcing `priceInr == 9` (`INR`/`month`) and `https://` URLs.
11. **Customer Subscription Integrity**: `/users/{userId}/memberships/{membershipId}` is gated by `hasValidUserMasterGate(userId)` + `isVerifiedOwner(userId)`, locks `amountInr` to `0` (`free`) or `9` (`plus_monthly`), and stores no sensitive card/CVV/bank secrets.

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 — Unverified Email Spoof (`create` on `/users/alice/entries/entry-1`)**:
   Authenticated as `alice` with `email_verified: false`.
   ```json
   {
     "id": "entry-1",
     "userId": "alice",
     "timestamp": "2026-11-03T10:00:00.000Z",
     "category": "Dream",
     "content": "Lucid flight",
     "sentiment": "positive",
     "moodTags": ["#lucid"],
     "summary": "Positive dream.",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
2. **Payload 2 — Cross-User Identity Spoofing (`create` on `/users/alice/entries/entry-2` with `userId: "bob"`)**:
   ```json
   {
     "id": "entry-2",
     "userId": "bob",
     "timestamp": "2026-11-03T10:00:00.000Z",
     "category": "Dream",
     "content": "Spoofed owner",
     "sentiment": "neutral",
     "moodTags": [],
     "summary": "Summary",
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
3. **Payload 3 — Orphaned Subcollection Write Without Master Gate (`create` on `/users/no_profile_user/entries/entry-3`)**:
   Authenticated as `no_profile_user` (`email_verified: true`), where `/users/no_profile_user` does NOT exist.
4. **Payload 4 — Shadow / Ghost Field Injection (`create` on `/users/alice/Profile` or `entries`)**:
   Includes unauthorized field `"isAdmin": true`.
   ```json
   {
     "uid": "alice",
     "displayName": "Alice",
     "isAdmin": true,
     "createdAt": "<SERVER_TIMESTAMP>",
     "updatedAt": "<SERVER_TIMESTAMP>"
   }
   ```
5. **Payload 5 — PII Injection into User Profile (`create` on `/users/alice`)**:
   Attempts to store `"email": "alice@example.com"` in `/users/alice`.
6. **Payload 6 — Path Variable ID Poisoning (`create` on `/users/alice/entries/bad$id!@#`)**:
   Document ID contains invalid characters outside `^[a-zA-Z0-9_\-]+$`.
7. **Payload 7 — Resource Exhaustion / Oversized String (`create` on `/users/alice/entries/entry-7`)**:
   `content` exceeds `20000` characters (`25000` chars).
8. **Payload 8 — Array Overflow / Type Poisoning (`create` on `/users/alice/entries/entry-8`)**:
   `moodTags` contains `25` elements (exceeding max `20`) or non-string first element `[12345]`.
9. **Payload 9 — Forged Client Timestamp (`create` on `/users/alice/entries/entry-9`)**:
   `createdAt` is set to a past timestamp (`2020-01-01T00:00:00Z`) instead of `request.time`.
10. **Payload 10 — System-Generated AI Field Tampering on Update (`update` on `/users/alice/entries/entry-1`)**:
    Owner attempts to overwrite AI-generated `sentiment: "positive"` or `summary: "Hacked summary"` after creation.
11. **Payload 11 — Immutable Field Mutation on Template Update (`update` on `/users/alice/templates/tpl-1`)**:
    Owner attempts to mutate `userId` or `createdAt` during an update.
12. **Payload 12 — Unauthorized Cross-User Read & Unscoped List Query (`get` / `list` on `/users/alice/entries` by `mallory`)**:
    Authenticated verified user `mallory` attempts to `get` or `list` `/users/alice/entries`.

---

## 3. Test Runner

Implemented in `/firestore.rules.test.ts` verifying all 12 adversarial payloads return `PERMISSION_DENIED`.
