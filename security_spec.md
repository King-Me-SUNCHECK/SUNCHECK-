# SUNCHECK Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: User email addresses and account roles exist exclusively in `/users_private/{userId}` and are readable/writable only by `request.auth.uid == userId`. `/profiles/{userId}` never stores emails.
2. **Identity Integrity**: Every post (`authorId`), comment (`authorId`), interaction (`userId`), and follow (`followerId`) must strictly equal `request.auth.uid` on creation and remain immutable on update.
3. **Self-Assigned Role Prevention**: During `/users_private/{userId}` creation, non-admin users may only set `role == 'member'` and cannot escalate to `'admin'`.
4. **Master Gate & Relational Integrity**: Every comment in `/posts/{postId}/comments/{commentId}` must reference an existing parent post at `/posts/{postId}` (`exists(...)` on create, `get(...)` on read/list).
5. **Tiered Updates**:
   - Post owners (`existing().authorId == request.auth.uid`) may update content fields (`title`, `body`, `visibility`, `community`, `updatedAt`).
   - Other verified users may ONLY update engagement counters (`likesCount`, `upvotesCount`, `repostsCount`, `commentsCount`, `pollOptions`, `updatedAt`) when atomically accompanied by an interaction or comment write (`existsAfter`).
6. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time`.
7. **Volumetric & ID Bounds**: All IDs match `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars), and every string/array field enforces strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Post Write**: `create /posts/p1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Post Write**: `create /posts/p1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Author Spoofing**: `create /posts/p1` with `authorId: "other_uid"` when `auth.uid == "attacker"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field**: `create /posts/p1` including extra field `isFeatured: true` -> `PERMISSION_DENIED`.
5. **Privilege Escalation**: `create /users_private/attacker` with `role: "admin"` -> `PERMISSION_DENIED`.
6. **PII Cross-Read**: `get /users_private/victim` as `auth.uid == "attacker"` -> `PERMISSION_DENIED`.
7. **Private Post Scraping**: `list /posts` querying `visibility == "private"` as non-author -> `PERMISSION_DENIED`.
8. **ID Poisoning**: `create /posts/../../bad$id` (invalid characters or > 128 chars) -> `PERMISSION_DENIED`.
9. **Oversized Body DoS**: `create /posts/p1` with `body` of 10,000 characters -> `PERMISSION_DENIED`.
10. **Non-Owner Content Tampering**: `update /posts/p1` modifying `body` or `authorId` as non-author -> `PERMISSION_DENIED`.
11. **Backdated Timestamp**: `create /posts/p1` with `createdAt` set to client date instead of `request.time` -> `PERMISSION_DENIED`.
12. **Orphaned Comment**: `create /posts/nonexistent_post/comments/c1` -> `PERMISSION_DENIED`.
