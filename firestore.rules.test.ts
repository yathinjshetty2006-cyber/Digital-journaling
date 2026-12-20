import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';

let testEnv: RulesTestEnvironment;

describe('Firestore Hardened Security Rules — Dirty Dozen Suite', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-digital-journal-security',
      firestore: {
        rules: readFileSync('firestore.rules', 'utf8'),
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      const now = Timestamp.now();
      await setDoc(doc(adminDb, 'users', 'alice'), {
        uid: 'alice',
        displayName: 'Alice',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(adminDb, 'users', 'alice', 'entries', 'entry-existing'), {
        id: 'entry-existing',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Initial dream log',
        sentiment: 'neutral',
        moodTags: ['#dream'],
        summary: 'Initial summary',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(adminDb, 'users', 'alice', 'templates', 'tpl-1'), {
        id: 'tpl-1',
        userId: 'alice',
        category: 'Dream',
        name: 'Dream Template',
        isActive: true,
        fields: [{ id: 'f1', label: 'Title', type: 'text' }],
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  it('1. Rejects unverified email user writes (Email Spoof Attack)', async () => {
    const unverifiedAlice = testEnv.authenticatedContext('alice', {
      email: 'alice@example.com',
      email_verified: false,
    });
    const db = unverifiedAlice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-1'), {
        id: 'entry-1',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Lucid flight',
        sentiment: 'positive',
        moodTags: ['#lucid'],
        summary: 'Positive dream.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('2. Rejects cross-user userId spoofing in payload', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-2'), {
        id: 'entry-2',
        userId: 'bob',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Spoofed owner',
        sentiment: 'neutral',
        moodTags: [],
        summary: 'Summary',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('3. Rejects orphaned subcollection write when parent user profile does not exist', async () => {
    const orphan = testEnv.authenticatedContext('no_profile_user', { email_verified: true });
    const db = orphan.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'no_profile_user', 'entries', 'entry-3'), {
        id: 'entry-3',
        userId: 'no_profile_user',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Orphaned entry',
        sentiment: 'neutral',
        moodTags: [],
        summary: 'Summary',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('4. Rejects shadow/ghost field injection (isAdmin: true)', async () => {
    const bob = testEnv.authenticatedContext('bob', { email_verified: true });
    const db = bob.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'bob'), {
        uid: 'bob',
        displayName: 'Bob',
        isAdmin: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('5. Rejects PII (email) injection into /users/{userId}', async () => {
    const bob = testEnv.authenticatedContext('bob', { email_verified: true });
    const db = bob.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'bob'), {
        uid: 'bob',
        displayName: 'Bob',
        email: 'bob@example.com',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('6. Rejects poisoned document IDs containing disallowed characters', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'bad$id!@#'), {
        id: 'bad$id!@#',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Valid content',
        sentiment: 'neutral',
        moodTags: [],
        summary: 'Summary',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('7. Rejects oversized content string (> 20000 chars)', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-7'), {
        id: 'entry-7',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'x'.repeat(20500),
        sentiment: 'neutral',
        moodTags: [],
        summary: 'Summary',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('8. Rejects moodTags array overflow (> 20 items) or non-string element', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-8'), {
        id: 'entry-8',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Valid',
        sentiment: 'neutral',
        moodTags: [12345],
        summary: 'Summary',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('9. Rejects forged client timestamp not matching request.time', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-9'), {
        id: 'entry-9',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Valid',
        sentiment: 'neutral',
        moodTags: [],
        summary: 'Summary',
        createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('10. Rejects tampering with system-generated AI summary/sentiment on update', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        sentiment: 'positive',
        summary: 'Tampered AI summary',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('11. Rejects immutable field (createdAt / category) mutation on template update', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'templates', 'tpl-1'), {
        category: 'SWOT',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('12. Rejects cross-user get and list queries', async () => {
    const mallory = testEnv.authenticatedContext('mallory', { email_verified: true });
    const db = mallory.firestore();
    await assertFails(getDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing')));
    await assertFails(
      getDocs(query(collection(db, 'users', 'alice', 'entries'), where('userId', '==', 'alice')))
    );
  });

  it('Allows valid verified owner create, scoped list, and allowed update', async () => {
    const alice = testEnv.authenticatedContext('alice', { email_verified: true });
    const db = alice.firestore();
    await assertSucceeds(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-valid'), {
        id: 'entry-valid',
        userId: 'alice',
        timestamp: '2026-11-03T10:00:00.000Z',
        category: 'Dream',
        content: 'Valid dream reflection',
        sentiment: 'positive',
        moodTags: ['#lucid'],
        summary: 'Clear reflection.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      getDocs(query(collection(db, 'users', 'alice', 'entries'), where('userId', '==', 'alice')))
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        favorite: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        favorite: 'yes',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        readLater: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        readLater: 'later',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        isRead: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        isRead: false,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        isRead: 'yes',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        summary: 'Overwritten existing summary',
        updatedAt: serverTimestamp(),
      })
    );

    // Entry without an AI summary can receive one via Generate AI Summary
    await assertSucceeds(
      setDoc(doc(db, 'users', 'alice', 'entries', 'entry-nosummary'), {
        id: 'entry-nosummary',
        userId: 'alice',
        timestamp: '2026-11-04T10:00:00.000Z',
        category: 'Gratitude',
        content: 'Evening gratitude entry without summary yet.',
        sentiment: 'positive',
        moodTags: ['#grateful'],
        summary: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-nosummary'), {
        summary: 'Quiet evening reflection centered on gratitude.',
        updatedAt: serverTimestamp(),
      })
    );

    // Verified owner can update bounded dailyWellnessGoal and dailyWellnessGoalFocus on profile
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice'), {
        dailyWellnessGoal: 3,
        dailyWellnessGoalFocus: 'Morning clarity and evening gratitude',
        updatedAt: serverTimestamp(),
      })
    );

    // Rejects out-of-bounds or non-integer dailyWellnessGoal and oversized focus label
    await assertFails(
      updateDoc(doc(db, 'users', 'alice'), {
        dailyWellnessGoal: 25,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice'), {
        dailyWellnessGoal: 0,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice'), {
        dailyWellnessGoal: '3',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice'), {
        dailyWellnessGoal: 2,
        dailyWellnessGoalFocus: 'x'.repeat(81),
        updatedAt: serverTimestamp(),
      })
    );

    // Verified owner can attach and later remove a valid audioNote on their entry
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        audioNote: {
          dataUrl: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////',
          mimeType: 'audio/webm',
          durationSeconds: 12.5,
          recordedAt: '2026-11-28T08:10:00.000Z',
        },
        updatedAt: serverTimestamp(),
      })
    );

    // Rejects non-audio data URLs or out-of-range duration on audioNote
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        audioNote: {
          dataUrl: 'data:text/html;base64,PHNjcmlwdD4=',
          mimeType: 'audio/webm',
          durationSeconds: 5,
          recordedAt: '2026-11-28T08:10:00.000Z',
        },
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', 'alice', 'entries', 'entry-existing'), {
        audioNote: {
          dataUrl: 'data:audio/webm;base64,AAAA',
          mimeType: 'audio/webm',
          durationSeconds: 300,
          recordedAt: '2026-11-28T08:10:00.000Z',
        },
        updatedAt: serverTimestamp(),
      })
    );

    // Verified owner can create and update a valid daily mood check-in
    await assertSucceeds(
      setDoc(doc(db, 'users', 'alice', 'moodCheckIns', '2026-12-15'), {
        id: '2026-12-15',
        userId: 'alice',
        dateKey: '2026-12-15',
        emotion: 'calm',
        sentiment: 'positive',
        intensity: 4,
        note: 'Quiet morning start.',
        recordedAt: '2026-12-15T08:00:00.000Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', 'alice', 'moodCheckIns', '2026-12-15'), {
        emotion: 'energized',
        sentiment: 'positive',
        intensity: 5,
        note: 'Great momentum after coffee.',
        recordedAt: '2026-12-15T09:15:00.000Z',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'moodCheckIns', '2026-12-16'), {
        id: '2026-12-16',
        userId: 'alice',
        dateKey: '2026-12-16',
        emotion: 'invalid_mood',
        sentiment: 'positive',
        intensity: 3,
        recordedAt: '2026-12-16T08:00:00.000Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(db, 'users', 'alice', 'moodCheckIns', '2026-12-17'), {
        id: '2026-12-17',
        userId: 'alice',
        dateKey: '2026-12-17',
        emotion: 'calm',
        sentiment: 'positive',
        intensity: 9,
        note: 'x'.repeat(161),
        recordedAt: '2026-12-17T08:00:00.000Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });
});

