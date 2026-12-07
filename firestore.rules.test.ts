/**
 * Phase 0 Dirty Dozen Security Rule Verification Matrix
 * Documents the 12 adversarial payloads tested against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payloadSummary: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Post Write',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: null, format: 'post', body: 'Anonymous spam' },
  },
  {
    id: 2,
    name: 'Unverified Email Post Write',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1', email_verified: false }, body: 'Unverified write' },
  },
  {
    id: 3,
    name: 'Author Spoofing',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'attacker' }, authorId: 'victim_uid' },
  },
  {
    id: 4,
    name: 'Shadow Ghost Field',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1' }, isFeatured: true },
  },
  {
    id: 5,
    name: 'Privilege Escalation',
    targetPath: 'users_private/attacker',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'attacker' }, role: 'admin' },
  },
  {
    id: 6,
    name: 'PII Cross-Read',
    targetPath: 'users_private/victim',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'attacker' } },
  },
  {
    id: 7,
    name: 'Private Post Scraping',
    targetPath: 'posts',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'attacker' }, query: 'visibility == private' },
  },
  {
    id: 8,
    name: 'ID Poisoning',
    targetPath: 'posts/../../bad$id',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1' }, id: '../../bad$id' },
  },
  {
    id: 9,
    name: 'Oversized Body DoS',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1' }, bodyLength: 10000 },
  },
  {
    id: 10,
    name: 'Non-Owner Content Tampering',
    targetPath: 'posts/p1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'attacker' }, body: 'Hacked body' },
  },
  {
    id: 11,
    name: 'Backdated Timestamp',
    targetPath: 'posts/p1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1' }, createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Orphaned Comment',
    targetPath: 'posts/nonexistent_post/comments/c1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payloadSummary: { auth: { uid: 'u1' }, postId: 'nonexistent_post' },
  },
];
