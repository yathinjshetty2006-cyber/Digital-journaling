import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from "firebase/auth";
import {
  initializeFirestore,
  enableNetwork,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  collection,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  deleteField,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  CustomerMembership,
  DailyMoodCheckIn,
  JournalAudioNote,
  JournalEntry,
  JournalTemplate,
  JournalCategory,
  MerchantPaymentConfig,
  PaymentReceipt,
} from "../types";
import {
  normalizeDailyWellnessGoal,
  normalizeDailyWellnessGoalFocus,
} from "../utils";
import {
  DEFAULT_CUSTOMER_MEMBERSHIP,
  DEFAULT_MERCHANT_PAYMENT_CONFIG,
  MEMBERSHIP_CURRENCY,
  MEMBERSHIP_MONTHLY_PRICE_INR,
  MEMBERSHIP_PLAN_NAME,
  normalizeCustomerMembership,
  normalizeMerchantPaymentConfig,
  normalizePaymentReceipt,
} from "../membership";
import type { CloudFontStudioPayload } from "../fontStudio";
import {
  createDailyMoodCheckIn,
  normalizeMoodCheckInEmotion,
  normalizeMoodCheckInIntensity,
  normalizeMoodCheckInNote,
  sanitizeMoodCheckIn,
} from "../moodCheckIn";
import { sanitizeAudioNote } from "../audioNote";

// Blueprint Validation Constants (synced verbatim with firebase-blueprint.json & firestore.rules)
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_ID_LENGTH = 128;
const MAX_DISPLAY_NAME_LENGTH = 100;
const MAX_TIMESTAMP_LENGTH = 64;
const MAX_CONTENT_LENGTH = 20000;
const MAX_SUMMARY_LENGTH = 2000;
const MAX_MOOD_EMOJI_LENGTH = 16;
const MAX_MOOD_TAGS = 20;
const MAX_TAG_LENGTH = 64;
const MAX_TEMPLATE_NAME_LENGTH = 128;
const MAX_TEMPLATE_FIELDS = 50;

const ALLOWED_CATEGORIES: JournalCategory[] = [
  "Dream",
  "Gratitude",
  "SWOT",
  "Calling",
  "Decision",
  "Habit",
];
const ALLOWED_SENTIMENTS = ["positive", "neutral", "negative"] as const;

// Initialize Firebase App & Services (auto-detect long polling for Cloud Run / proxy compatibility)
const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type FirebaseConnectionState = "unknown" | "connected" | "offline";

export interface WebSocketCloseLikeEvent {
  type?: string;
  code?: number;
  reason?: unknown;
  wasClean?: boolean;
  message?: unknown;
  error?: unknown;
  preventDefault?: () => void;
  stopPropagation?: () => void;
  stopImmediatePropagation?: () => void;
}

export interface WebSocketLike {
  readyState?: number;
  addEventListener: (type: string, listener: (event: any) => void) => void;
  removeEventListener: (type: string, listener: (event: any) => void) => void;
}

let currentConnectionState: FirebaseConnectionState = "unknown";
let silentWsHandlerInstalled = false;
let firestoreAssertionTripped = false;
let reconnectInFlight: Promise<void> | null = null;
const assertionListeners = new Set<() => void>();

export function isFirestoreHealthy(): boolean {
  return !firestoreAssertionTripped;
}

export function resetFirestoreHealthForTest(): void {
  firestoreAssertionTripped = false;
  currentConnectionState = "unknown";
}

export function subscribeFirestoreAssertionFailure(
  listener: () => void
): () => void {
  assertionListeners.add(listener);
  if (firestoreAssertionTripped) {
    listener();
  }
  return () => {
    assertionListeners.delete(listener);
  };
}

export function isFirestoreInternalAssertionError(error: unknown): boolean {
  if (!error) return false;
  const rawMessage =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === "object" &&
            "message" in error &&
            typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : String(error);
  const msg = rawMessage.toLowerCase();
  return (
    msg.includes("internal assertion failed") ||
    msg.includes("(id: ca9)") ||
    msg.includes("(id: b815)")
  );
}

export function markFirestoreAssertionTripped(error?: unknown): void {
  const firstTrip = !firestoreAssertionTripped;
  firestoreAssertionTripped = true;
  currentConnectionState = "offline";
  if (firstTrip) {
    console.warn(
      "[Firebase] Firestore stream entered an unexpected internal state; switching to safe local mode until reload.",
      error instanceof Error ? error.message.slice(0, 200) : ""
    );
    assertionListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber cleanup errors
      }
    });
  }
}

function wrapSafeUnsubscribe(rawUnsubscribe: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    try {
      rawUnsubscribe();
    } catch (error) {
      if (isFirestoreInternalAssertionError(error)) {
        markFirestoreAssertionTripped(error);
      }
    }
  };
}

export function isFirebaseDebugMode(): boolean {
  try {
    if ((globalThis as Record<string, unknown>).__FIREBASE_DEBUG__ === true) {
      return true;
    }
    const env = (import.meta as { env?: Record<string, unknown> }).env;
    if (env?.VITE_DEBUG === "true" || env?.VITE_FIREBASE_DEBUG === "true") {
      return true;
    }
    if (typeof window !== "undefined") {
      const searchDebug = new URLSearchParams(window.location.search).get("debug");
      if (searchDebug === "true" || searchDebug === "1") {
        return true;
      }
      const storedDebug =
        window.localStorage?.getItem("firebase_debug") ??
        window.localStorage?.getItem("debug");
      if (storedDebug === "true" || storedDebug === "1") {
        return true;
      }
    }
  } catch {
    // Ignore storage/URL access restrictions
  }
  return false;
}

export function getFirebaseConnectionState(): FirebaseConnectionState {
  return currentConnectionState;
}

export function hasHealthyNetworkConnection(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    currentConnectionState = "offline";
    return false;
  }
  return true;
}

export function isWebSocketOpen(
  socket: { readyState?: number } | null | undefined
): boolean {
  if (!socket || typeof socket.readyState !== "number") {
    return false;
  }
  const openState = typeof WebSocket !== "undefined" ? WebSocket.OPEN : 1;
  return socket.readyState === openState;
}

export function isWebSocketCloseError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === "string") {
    return error.toLowerCase().includes("websocket closed without opened");
  }
  if (typeof error !== "object") return false;
  const errObj = error as { message?: unknown; reason?: unknown; type?: unknown; wasClean?: unknown };
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof errObj.message === "string"
        ? errObj.message
        : typeof errObj.reason === "string"
          ? errObj.reason
          : "";
  const message = rawMessage.toLowerCase();
  if (message.includes("websocket closed without opened")) {
    return true;
  }
  if (
    message.includes("websocket") &&
    (message.includes("closed") || message.includes("failed to connect"))
  ) {
    return true;
  }
  return errObj.type === "close" && errObj.wasClean === false;
}

/**
 * Explicit handler for WebSocket close events/errors.
 * Updates connection state to offline, prevents event/error propagation as an
 * application-critical failure, and logs diagnostic details only in debug mode.
 */
export function handleWebSocketCloseEvent(
  event?: WebSocketCloseLikeEvent | unknown,
  sourceError?: unknown,
  debugOverride?: boolean
): void {
  currentConnectionState = "offline";

  if (event && typeof event === "object") {
    const evt = event as WebSocketCloseLikeEvent;
    evt.preventDefault?.();
    evt.stopPropagation?.();
    evt.stopImmediatePropagation?.();
  }

  const debugEnabled = debugOverride ?? isFirebaseDebugMode();
  if (!debugEnabled) {
    return;
  }

  const evtObj =
    event && typeof event === "object" ? (event as WebSocketCloseLikeEvent) : undefined;
  const detail =
    sourceError instanceof Error
      ? sourceError.message
      : typeof sourceError === "string"
        ? sourceError
        : evtObj?.reason ?? evtObj?.message ?? "WebSocket closed without opened.";

  console.debug("[Firebase Debug] Suppressed non-critical WebSocket close event:", {
    code: evtObj?.code,
    wasClean: evtObj?.wasClean,
    detail,
  });
}

export function attachSilentWebSocketCloseHandler(
  socket: WebSocketLike | null | undefined,
  debugOverride?: boolean
): () => void {
  if (!socket) return () => {};

  const openState = typeof WebSocket !== "undefined" ? WebSocket.OPEN : 1;
  let opened = socket.readyState === openState;

  const handleOpen = () => {
    opened = true;
  };

  const handleClose = (event: WebSocketCloseLikeEvent) => {
    if (!opened || event?.wasClean === false || !isWebSocketOpen(socket)) {
      handleWebSocketCloseEvent(event, undefined, debugOverride);
    }
  };

  const handleError = (event: WebSocketCloseLikeEvent) => {
    if (!isWebSocketOpen(socket)) {
      handleWebSocketCloseEvent(
        event,
        event?.error ?? new Error("WebSocket closed without opened."),
        debugOverride
      );
    }
  };

  socket.addEventListener("open", handleOpen);
  socket.addEventListener("close", handleClose);
  socket.addEventListener("error", handleError);

  return () => {
    socket.removeEventListener("open", handleOpen);
    socket.removeEventListener("close", handleClose);
    socket.removeEventListener("error", handleError);
  };
}

export function installSilentWebSocketErrorHandler(): void {
  if (typeof window === "undefined" || silentWsHandlerInstalled) {
    return;
  }
  silentWsHandlerInstalled = true;

  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    if (isFirestoreInternalAssertionError(event.reason)) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      markFirestoreAssertionTripped(event.reason);
      return;
    }
    if (isWebSocketCloseError(event.reason)) {
      handleWebSocketCloseEvent(event, event.reason);
    }
  });

  window.addEventListener("error", (event: ErrorEvent) => {
    const candidate = event.error ?? event.message;
    if (isFirestoreInternalAssertionError(candidate)) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      markFirestoreAssertionTripped(candidate);
      return;
    }
    if (isWebSocketCloseError(candidate)) {
      handleWebSocketCloseEvent(event, candidate);
    }
  });
}

installSilentWebSocketErrorHandler();

export class CloudOfflineError extends Error {
  constructor(message = "Cloud backend is temporarily offline; continuing in local mode.") {
    super(message);
    this.name = "CloudOfflineError";
  }
}

export function isNetworkOrOfflineError(error: unknown): boolean {
  if (error instanceof CloudOfflineError) return true;
  if (isWebSocketCloseError(error)) return true;
  if (!error || typeof error !== "object") return false;
  const errObj = error as { code?: unknown; message?: unknown };
  const code = typeof errObj.code === "string" ? errObj.code.toLowerCase() : "";
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof errObj.message === "string"
        ? errObj.message.toLowerCase()
        : String(error).toLowerCase();

  if (
    code === "unavailable" ||
    code === "auth/network-request-failed" ||
    code === "network-request-failed"
  ) {
    return true;
  }

  return (
    message.includes("the client is offline") ||
    message.includes("network-request-failed") ||
    message.includes("could not reach cloud firestore") ||
    message.includes("fetching auth token failed") ||
    (message.includes("failed to get document") && message.includes("offline"))
  );
}

export function isCloudOfflineError(error: unknown): boolean {
  return isNetworkOrOfflineError(error);
}

export async function reconnectFirestoreNetwork(): Promise<void> {
  if (!isFirestoreHealthy() || !hasHealthyNetworkConnection()) {
    return;
  }
  // Only re-enable network when explicitly offline; calling enableNetwork() while
  // streams are already active can race pendingResponses in Firestore watch targets.
  if (currentConnectionState !== "offline") {
    return;
  }
  if (reconnectInFlight) {
    return reconnectInFlight;
  }
  reconnectInFlight = (async () => {
    try {
      await enableNetwork(db);
      currentConnectionState = "connected";
    } catch (error) {
      if (isFirestoreInternalAssertionError(error)) {
        markFirestoreAssertionTripped(error);
        return;
      }
      if (isWebSocketCloseError(error)) {
        handleWebSocketCloseEvent(undefined, error);
        return;
      }
      if (isNetworkOrOfflineError(error)) {
        currentConnectionState = "offline";
      }
    } finally {
      reconnectInFlight = null;
    }
  })();
  return reconnectInFlight;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isFirestoreInternalAssertionError(error)) {
    markFirestoreAssertionTripped(error);
    throw new CloudOfflineError(
      "Firestore stream interrupted; continuing in local mode."
    );
  }
  if (isWebSocketCloseError(error)) {
    handleWebSocketCloseEvent(undefined, error);
    throw new CloudOfflineError(
      error instanceof Error ? error.message : String(error)
    );
  }
  if (isNetworkOrOfflineError(error)) {
    currentConnectionState = "offline";
    throw new CloudOfflineError(
      error instanceof Error ? error.message : String(error)
    );
  }

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on boot
export async function testConnection() {
  if (!isFirestoreHealthy() || !hasHealthyNetworkConnection()) {
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    currentConnectionState = "connected";
  } catch (error) {
    if (isFirestoreInternalAssertionError(error)) {
      markFirestoreAssertionTripped(error);
      return;
    }
    if (isWebSocketCloseError(error)) {
      handleWebSocketCloseEvent(undefined, error);
      return;
    }
    if (isNetworkOrOfflineError(error)) {
      currentConnectionState = "offline";
      if (isFirebaseDebugMode()) {
        console.debug(
          "[Firebase Debug] Firestore connection is currently offline; operating in local mode until reconnected."
        );
      }
    }
  }
}

testConnection();

// Recursive sanitizer to strip undefined keys before writing to Firestore
function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val !== null && typeof val === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefinedDeep(v);
      }
    }
    return cleaned as T;
  }
  return val;
}

function sanitizeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, MAX_ID_LENGTH);
  if (!cleaned || !ID_REGEX.test(cleaned)) {
    return `id-${Date.now()}`;
  }
  return cleaned;
}

function sanitizeEntryPayload(userId: string, entry: JournalEntry) {
  const safeId = sanitizeId(entry.id);
  const safeCategory: JournalCategory = ALLOWED_CATEGORIES.includes(
    entry.category
  )
    ? entry.category
    : "Dream";
  const safeSentiment = ALLOWED_SENTIMENTS.includes(entry.sentiment)
    ? entry.sentiment
    : "neutral";
  const safeTags = Array.isArray(entry.moodTags)
    ? entry.moodTags
        .filter((t): t is string => typeof t === "string")
        .slice(0, MAX_MOOD_TAGS)
        .map((t) => t.slice(0, MAX_TAG_LENGTH))
    : [];

  const base: Record<string, unknown> = {
    id: safeId,
    userId,
    timestamp: String(entry.timestamp || new Date().toISOString()).slice(
      0,
      MAX_TIMESTAMP_LENGTH
    ),
    category: safeCategory,
    content: String(entry.content || "").slice(0, MAX_CONTENT_LENGTH),
    sentiment: safeSentiment,
    moodTags: safeTags,
    summary:
      typeof entry.summary === "string"
        ? entry.summary.trim().slice(0, MAX_SUMMARY_LENGTH)
        : "",
  };

  if (typeof entry.moodEmoji === "string" && entry.moodEmoji.length > 0) {
    base.moodEmoji = entry.moodEmoji.slice(0, MAX_MOOD_EMOJI_LENGTH);
  }
  if (typeof entry.favorite === "boolean") {
    base.favorite = entry.favorite;
  }
  if (typeof entry.readLater === "boolean") {
    base.readLater = entry.readLater;
  }
  if (typeof entry.isRead === "boolean") {
    base.isRead = entry.isRead;
  }
  const safeAudioNote = sanitizeAudioNote(entry.audioNote);
  if (safeAudioNote) {
    base.audioNote = safeAudioNote;
  }
  if (entry.dreamDetails && typeof entry.dreamDetails === "object") {
    base.dreamDetails = stripUndefinedDeep(entry.dreamDetails);
  }
  if (entry.gratitudeDetails && typeof entry.gratitudeDetails === "object") {
    base.gratitudeDetails = stripUndefinedDeep(entry.gratitudeDetails);
  }
  if (entry.swotDetails && typeof entry.swotDetails === "object") {
    base.swotDetails = stripUndefinedDeep(entry.swotDetails);
  }
  if (entry.callingDetails && typeof entry.callingDetails === "object") {
    base.callingDetails = stripUndefinedDeep(entry.callingDetails);
  }
  if (entry.decisionDetails && typeof entry.decisionDetails === "object") {
    base.decisionDetails = stripUndefinedDeep(entry.decisionDetails);
  }
  if (entry.habitDetails && typeof entry.habitDetails === "object") {
    base.habitDetails = stripUndefinedDeep(entry.habitDetails);
  }

  return { safeId, data: base };
}

function sanitizeTemplatePayload(userId: string, template: JournalTemplate) {
  const safeId = sanitizeId(template.id);
  const safeCategory: JournalCategory = ALLOWED_CATEGORIES.includes(
    template.category
  )
    ? template.category
    : "Dream";
  const safeName =
    String(template.name || "Custom Template")
      .trim()
      .slice(0, MAX_TEMPLATE_NAME_LENGTH) || "Custom Template";
  const safeFields = Array.isArray(template.fields)
    ? template.fields
        .filter((f) => f !== null && typeof f === "object")
        .slice(0, MAX_TEMPLATE_FIELDS)
        .map((f) => stripUndefinedDeep(f))
    : [];

  return {
    safeId,
    data: {
      id: safeId,
      userId,
      category: safeCategory,
      name: safeName,
      isActive: Boolean(template.isActive),
      fields: safeFields,
    },
  };
}

// Ensure Master User Profile exists (PII-free: uid, displayName, createdAt, updatedAt)
export async function ensureUserProfile(user: User): Promise<"ready" | "offline"> {
  if (!isFirestoreHealthy()) {
    return "offline";
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "offline";
  }

  try {
    await user.getIdToken(false);
  } catch (tokenError) {
    if (isNetworkOrOfflineError(tokenError)) {
      return "offline";
    }
    throw tokenError;
  }

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);

  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
  } catch (error) {
    if (isNetworkOrOfflineError(error)) {
      return "offline";
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!exists) {
    const rawName =
      user.displayName?.trim() ||
      user.email?.split("@")[0]?.trim() ||
      "Journaler";
    const displayName =
      rawName.slice(0, MAX_DISPLAY_NAME_LENGTH) || "Journaler";
    try {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isNetworkOrOfflineError(error)) {
        return "offline";
      }
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  return "ready";
}

export interface UserProfilePreferences {
  dailyWellnessGoal?: number;
  dailyWellnessGoalFocus?: string;
}

export function subscribeUserProfile(
  userId: string,
  onSuccess: (prefs: UserProfilePreferences) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const userPath = `users/${userId}`;
  const userRef = doc(db, "users", userId);

  return wrapSafeUnsubscribe(
    onSnapshot(
      userRef,
      (docSnap) => {
        if (!docSnap.exists()) return;
        const raw = docSnap.data();
        const prefs: UserProfilePreferences = {};
        if (typeof raw.dailyWellnessGoal === "number") {
          prefs.dailyWellnessGoal = normalizeDailyWellnessGoal(
            raw.dailyWellnessGoal
          );
        }
        if (typeof raw.dailyWellnessGoalFocus === "string") {
          prefs.dailyWellnessGoalFocus = normalizeDailyWellnessGoalFocus(
            raw.dailyWellnessGoalFocus
          );
        }
        onSuccess(prefs);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, userPath);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function updateUserDailyWellnessGoalInFirestore(
  userId: string,
  dailyWellnessGoal: number,
  dailyWellnessGoalFocus = ""
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const userPath = `users/${userId}`;
  const userRef = doc(db, "users", userId);
  const safeGoal = normalizeDailyWellnessGoal(dailyWellnessGoal);
  const safeFocus = normalizeDailyWellnessGoalFocus(dailyWellnessGoalFocus);

  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!exists) {
    const currentUser = auth.currentUser;
    const rawName =
      currentUser?.displayName?.trim() ||
      currentUser?.email?.split("@")[0]?.trim() ||
      "Journaler";
    const displayName =
      rawName.slice(0, MAX_DISPLAY_NAME_LENGTH) || "Journaler";
    try {
      await setDoc(userRef, {
        uid: userId,
        displayName,
        dailyWellnessGoal: safeGoal,
        dailyWellnessGoalFocus: safeFocus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return;
  }

  try {
    await updateDoc(userRef, {
      dailyWellnessGoal: safeGoal,
      dailyWellnessGoalFocus: safeFocus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

// Authentication Helpers
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

// Firestore Real-Time Listener for User Entries (Query Enforcer compliant)
export function subscribeUserEntries(
  userId: string,
  onSuccess: (entries: JournalEntry[]) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const entriesPath = `users/${userId}/entries`;
  const entriesRef = collection(db, "users", userId, "entries");
  const q = query(entriesRef, where("userId", "==", userId));

  return wrapSafeUnsubscribe(
    onSnapshot(
      q,
      (snapshot) => {
        const items: JournalEntry[] = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data();
          const {
            createdAt: _c,
            updatedAt: _u,
            userId: _uid,
            ...rest
          } = raw;
          items.push({
            ...(rest as JournalEntry),
            id: docSnap.id,
          });
        });
        items.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        onSuccess(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, entriesPath);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserEntryToFirestore(
  userId: string,
  entry: JournalEntry
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const { safeId, data } = sanitizeEntryPayload(userId, entry);
  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(entryRef, {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      const updatePayload: Record<string, unknown> = {
        content: data.content,
        updatedAt: serverTimestamp(),
      };
      if (data.moodEmoji !== undefined) {
        updatePayload.moodEmoji = data.moodEmoji;
      }
      if (data.favorite !== undefined) {
        updatePayload.favorite = data.favorite;
      }
      await updateDoc(entryRef, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function updateUserEntryFavoriteInFirestore(
  userId: string,
  entry: JournalEntry,
  favorite: boolean
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entry.id);
  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    await saveUserEntryToFirestore(userId, { ...entry, favorite });
    return;
  }

  try {
    await updateDoc(entryRef, {
      favorite: Boolean(favorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserEntryReadLaterInFirestore(
  userId: string,
  entry: JournalEntry,
  readLater: boolean
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entry.id);
  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    await saveUserEntryToFirestore(userId, { ...entry, readLater });
    return;
  }

  try {
    await updateDoc(entryRef, {
      readLater: Boolean(readLater),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserEntryReadStatusInFirestore(
  userId: string,
  entry: JournalEntry,
  isRead: boolean
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entry.id);
  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    await saveUserEntryToFirestore(userId, { ...entry, isRead });
    return;
  }

  try {
    await updateDoc(entryRef, {
      isRead: Boolean(isRead),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserEntryAudioNoteInFirestore(
  userId: string,
  entry: JournalEntry,
  audioNote: JournalAudioNote | undefined
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entry.id);
  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);
  const safeAudioNote = sanitizeAudioNote(audioNote);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    if (!safeAudioNote) return;
    await saveUserEntryToFirestore(userId, { ...entry, audioNote: safeAudioNote });
    return;
  }

  try {
    await updateDoc(entryRef, {
      audioNote: safeAudioNote ? safeAudioNote : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserEntrySummaryInFirestore(
  userId: string,
  entry: JournalEntry,
  summary: string
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entry.id);
  const safeSummary = String(summary || "")
    .trim()
    .slice(0, MAX_SUMMARY_LENGTH);
  if (!safeSummary) return;

  const path = `users/${userId}/entries/${safeId}`;
  const entryRef = doc(db, "users", userId, "entries", safeId);

  let exists = false;
  try {
    const snap = await getDoc(entryRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    await saveUserEntryToFirestore(userId, { ...entry, summary: safeSummary });
    return;
  }

  try {
    await updateDoc(entryRef, {
      summary: safeSummary,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserEntryFromFirestore(
  userId: string,
  entryId: string
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeId = sanitizeId(entryId);
  const path = `users/${userId}/entries/${safeId}`;
  try {
    const entryRef = doc(db, "users", userId, "entries", safeId);
    await deleteDoc(entryRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Firestore Real-Time Listener for User Templates (Query Enforcer compliant)
export function subscribeUserTemplates(
  userId: string,
  onSuccess: (templates: JournalTemplate[]) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const path = `users/${userId}/templates`;
  const templatesRef = collection(db, "users", userId, "templates");
  const q = query(templatesRef, where("userId", "==", userId));

  return wrapSafeUnsubscribe(
    onSnapshot(
      q,
      (snapshot) => {
        const items: JournalTemplate[] = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data();
          const {
            createdAt: _c,
            updatedAt: _u,
            userId: _uid,
            ...rest
          } = raw;
          items.push({
            ...(rest as JournalTemplate),
            id: docSnap.id,
          });
        });
        if (items.length > 0) {
          onSuccess(items);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserTemplatesToFirestore(
  userId: string,
  templates: JournalTemplate[]
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const collectionPath = `users/${userId}/templates`;
  const templatesRef = collection(db, "users", userId, "templates");

  let existingMap = new Map<string, Record<string, unknown>>();
  try {
    const existingSnap = await getDocs(
      query(templatesRef, where("userId", "==", userId))
    );
    existingSnap.forEach((d) => {
      existingMap.set(d.id, d.data());
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }

  const nextIds = new Set<string>();

  for (const t of templates) {
    const { safeId, data } = sanitizeTemplatePayload(userId, t);
    nextIds.add(safeId);
    const docPath = `${collectionPath}/${safeId}`;
    const tRef = doc(db, "users", userId, "templates", safeId);

    if (!existingMap.has(safeId)) {
      try {
        await setDoc(tRef, {
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    } else {
      const prev = existingMap.get(safeId)!;
      const changed =
        prev.name !== data.name ||
        prev.isActive !== data.isActive ||
        JSON.stringify(prev.fields) !== JSON.stringify(data.fields);

      if (changed) {
        try {
          await updateDoc(tRef, {
            name: data.name,
            isActive: data.isActive,
            fields: data.fields,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, docPath);
        }
      }
    }
  }

  // Delete templates removed in Template Studio
  for (const existingId of existingMap.keys()) {
    if (!nextIds.has(existingId)) {
      const docPath = `${collectionPath}/${existingId}`;
      try {
        await deleteDoc(doc(db, "users", userId, "templates", existingId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    }
  }
}

export function subscribeUserMoodCheckIns(
  userId: string,
  onSuccess: (checkIns: DailyMoodCheckIn[]) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const path = `users/${userId}/moodCheckIns`;
  const checkInsRef = collection(db, "users", userId, "moodCheckIns");
  const q = query(checkInsRef, where("userId", "==", userId), limit(30));

  return wrapSafeUnsubscribe(
    onSnapshot(
      q,
      (snapshot) => {
        const items: DailyMoodCheckIn[] = [];
        snapshot.forEach((docSnap) => {
          const clean = sanitizeMoodCheckIn({
            ...docSnap.data(),
            id: docSnap.id,
          });
          if (clean) {
            items.push(clean);
          }
        });
        items.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        onSuccess(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserMoodCheckInToFirestore(
  userId: string,
  checkIn: DailyMoodCheckIn
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const cleanCheckIn =
    sanitizeMoodCheckIn(checkIn) ??
    createDailyMoodCheckIn(normalizeMoodCheckInEmotion(checkIn.emotion), {
      intensity: normalizeMoodCheckInIntensity(checkIn.intensity),
      note: normalizeMoodCheckInNote(checkIn.note),
    });

  const safeId = sanitizeId(cleanCheckIn.dateKey);
  const path = `users/${userId}/moodCheckIns/${safeId}`;
  const ref = doc(db, "users", userId, "moodCheckIns", safeId);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    const createPayload: Record<string, unknown> = {
      id: safeId,
      userId,
      dateKey: cleanCheckIn.dateKey,
      emotion: cleanCheckIn.emotion,
      sentiment: cleanCheckIn.sentiment,
      intensity: cleanCheckIn.intensity,
      recordedAt: cleanCheckIn.recordedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanCheckIn.note) {
      createPayload.note = cleanCheckIn.note;
    }

    try {
      await setDoc(ref, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  const updatePayload: Record<string, unknown> = {
    emotion: cleanCheckIn.emotion,
    sentiment: cleanCheckIn.sentiment,
    intensity: cleanCheckIn.intensity,
    note: cleanCheckIn.note ? cleanCheckIn.note : deleteField(),
    recordedAt: cleanCheckIn.recordedAt,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMerchantPaymentConfig(): Promise<MerchantPaymentConfig> {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const path = "appConfig/membership";
  const configRef = doc(db, "appConfig", "membership");
  try {
    const docSnap = await getDoc(configRef);
    if (!docSnap.exists()) {
      return { ...DEFAULT_MERCHANT_PAYMENT_CONFIG };
    }
    return normalizeMerchantPaymentConfig(
      docSnap.data() as Partial<MerchantPaymentConfig>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeMerchantPaymentConfig(
  onSuccess: (config: MerchantPaymentConfig) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const path = "appConfig/membership";
  const configRef = doc(db, "appConfig", "membership");

  return wrapSafeUnsubscribe(
    onSnapshot(
      configRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          onSuccess({ ...DEFAULT_MERCHANT_PAYMENT_CONFIG });
          return;
        }
        onSuccess(
          normalizeMerchantPaymentConfig(
            docSnap.data() as Partial<MerchantPaymentConfig>
          )
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveMerchantPaymentConfigToFirestore(
  userId: string,
  config: MerchantPaymentConfig
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const path = "appConfig/membership";
  const configRef = doc(db, "appConfig", "membership");
  const normalized = normalizeMerchantPaymentConfig(config);

  let exists = false;
  try {
    const snap = await getDoc(configRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(configRef, {
        id: "membership",
        planName: MEMBERSHIP_PLAN_NAME,
        priceInr: MEMBERSHIP_MONTHLY_PRICE_INR,
        currency: MEMBERSHIP_CURRENCY,
        interval: "month",
        payeeName: normalized.payeeName,
        upiId: normalized.upiId,
        paymentLinkUrl: normalized.paymentLinkUrl,
        bankLabel: normalized.bankLabel,
        preferredMethod: normalized.preferredMethod,
        isConfigured: normalized.isConfigured,
        updatedByUid: sanitizeId(userId),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  try {
    await updateDoc(configRef, {
      planName: MEMBERSHIP_PLAN_NAME,
      priceInr: MEMBERSHIP_MONTHLY_PRICE_INR,
      payeeName: normalized.payeeName,
      upiId: normalized.upiId,
      paymentLinkUrl: normalized.paymentLinkUrl,
      bankLabel: normalized.bankLabel,
      preferredMethod: normalized.preferredMethod,
      isConfigured: normalized.isConfigured,
      updatedByUid: sanitizeId(userId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserMembership(
  userId: string,
  onSuccess: (membership: CustomerMembership) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const path = `users/${userId}/memberships/current`;
  const ref = doc(db, "users", userId, "memberships", "current");

  return wrapSafeUnsubscribe(
    onSnapshot(
      ref,
      (docSnap) => {
        if (!docSnap.exists()) {
          onSuccess({ ...DEFAULT_CUSTOMER_MEMBERSHIP });
          return;
        }
        onSuccess(
          normalizeCustomerMembership(
            docSnap.data() as Partial<CustomerMembership>
          )
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserMembershipToFirestore(
  userId: string,
  membership: CustomerMembership
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const path = `users/${userId}/memberships/current`;
  const ref = doc(db, "users", userId, "memberships", "current");
  const normalized = normalizeCustomerMembership(membership);
  const safeUid = sanitizeId(userId);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    const payload: Record<string, unknown> = {
      id: "current",
      userId: safeUid,
      planId: normalized.planId,
      planName: normalized.planName,
      amountInr: normalized.amountInr,
      currency: normalized.currency,
      interval: normalized.interval,
      status: normalized.status,
      paymentMethodLabel: normalized.paymentMethodLabel,
      startedAt: normalized.startedAt,
      renewsAt: normalized.renewsAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (normalized.upiTransactionRef) {
      payload.upiTransactionRef = normalized.upiTransactionRef;
    }

    try {
      await setDoc(ref, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  const updatePayload: Record<string, unknown> = {
    planId: normalized.planId,
    planName: normalized.planName,
    amountInr: normalized.amountInr,
    status: normalized.status,
    paymentMethodLabel: normalized.paymentMethodLabel,
    upiTransactionRef: normalized.upiTransactionRef
      ? normalized.upiTransactionRef
      : deleteField(),
    startedAt: normalized.startedAt,
    renewsAt: normalized.renewsAt,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Font Studio Cloud Sync (compact metadata & presets only; no binaries/images)
// ============================================================================

function sanitizeFontStudioDesignForCloud(
  rawDesign: CloudFontStudioPayload["design"]
): Record<string, unknown> {
  const cleaned = stripUndefinedDeep({ ...(rawDesign as Record<string, unknown>) });
  delete cleaned.insertedImage;
  return cleaned;
}

export function subscribeUserFontStudioSettings(
  userId: string,
  onSuccess: (payload: Partial<CloudFontStudioPayload> | null) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const safeUid = sanitizeId(userId);
  const path = `users/${safeUid}/fontStudio/settings`;
  const ref = doc(db, "users", safeUid, "fontStudio", "settings");

  return wrapSafeUnsubscribe(
    onSnapshot(
      ref,
      (docSnap) => {
        if (!docSnap.exists()) {
          onSuccess(null);
          return;
        }
        const raw = docSnap.data();
        onSuccess({
          defaultFontFamily:
            typeof raw.defaultFontFamily === "string" ? raw.defaultFontFamily : undefined,
          activePresetId:
            typeof raw.activePresetId === "string" ? raw.activePresetId : undefined,
          roles: raw.roles as CloudFontStudioPayload["roles"] | undefined,
          design: raw.design as CloudFontStudioPayload["design"] | undefined,
          savedPresets: Array.isArray(raw.savedPresets)
            ? (raw.savedPresets as CloudFontStudioPayload["savedPresets"])
            : undefined,
          updatedAt:
            typeof raw.clientUpdatedAt === "string" ? raw.clientUpdatedAt : "",
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserFontStudioSettingsToFirestore(
  userId: string,
  payload: CloudFontStudioPayload
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const safeUid = sanitizeId(userId);
  const path = `users/${safeUid}/fontStudio/settings`;
  const ref = doc(db, "users", safeUid, "fontStudio", "settings");

  const safeDesign = sanitizeFontStudioDesignForCloud(payload.design);
  const safeRoles = stripUndefinedDeep(payload.roles);
  const safePresets = Array.isArray(payload.savedPresets)
    ? payload.savedPresets.slice(0, 24).map((preset) => {
        const cleanPresetDesign = stripUndefinedDeep({
          ...(preset.design as Record<string, unknown>),
        });
        delete cleanPresetDesign.insertedImage;
        return {
          id: String(preset.id || `custom_${Date.now()}`).slice(0, 80),
          name: String(preset.name || "Custom Preset").slice(0, 60),
          description: String(preset.description || "").slice(0, 140),
          isBuiltIn: false,
          roles: stripUndefinedDeep(preset.roles),
          design: cleanPresetDesign,
        };
      })
    : [];

  const sharedFields: Record<string, unknown> = {
    defaultFontFamily:
      String(payload.defaultFontFamily || "'Lato', system-ui, sans-serif")
        .trim()
        .slice(0, 120) || "'Lato', system-ui, sans-serif",
    activePresetId:
      String(payload.activePresetId || "editorial-classic")
        .trim()
        .slice(0, 80) || "editorial-classic",
    roles: safeRoles,
    design: safeDesign,
    savedPresets: safePresets,
    clientUpdatedAt: String(payload.updatedAt || new Date().toISOString()).slice(
      0,
      MAX_TIMESTAMP_LENGTH
    ),
    updatedAt: serverTimestamp(),
  };

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(ref, {
        id: "settings",
        userId: safeUid,
        ...sharedFields,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  try {
    await updateDoc(ref, sharedFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Private Customer Payment Receipts & Invoice History Subcollection
// ============================================================================

export function subscribeUserPaymentReceipts(
  userId: string,
  onSuccess: (receipts: PaymentReceipt[]) => void,
  onError?: (error: unknown) => void
) {
  if (!isFirestoreHealthy()) {
    onError?.(new CloudOfflineError());
    return () => {};
  }
  const safeUid = sanitizeId(userId);
  const path = `users/${safeUid}/receipts`;
  const receiptsRef = collection(db, "users", safeUid, "receipts");
  const q = query(receiptsRef, where("userId", "==", safeUid), limit(50));

  return wrapSafeUnsubscribe(
    onSnapshot(
      q,
      (snapshot) => {
        const items: PaymentReceipt[] = [];
        snapshot.forEach((docSnap) => {
          const clean = normalizePaymentReceipt({
            ...(docSnap.data() as Partial<PaymentReceipt>),
            id: docSnap.id,
          });
          if (clean) {
            items.push(clean);
          }
        });
        items.sort(
          (a, b) =>
            new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime()
        );
        onSuccess(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (e) {
          if (onError) onError(e);
        }
      }
    )
  );
}

export async function saveUserPaymentReceiptToFirestore(
  userId: string,
  receipt: PaymentReceipt
) {
  if (!isFirestoreHealthy()) {
    throw new CloudOfflineError();
  }
  const normalized = normalizePaymentReceipt(receipt);
  if (!normalized) return;

  const safeUid = sanitizeId(userId);
  const safeId = sanitizeId(normalized.id).slice(0, 64);
  const path = `users/${safeUid}/receipts/${safeId}`;
  const ref = doc(db, "users", safeUid, "receipts", safeId);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  // Receipts are immutable for customers once recorded; only owner admin updates verification status.
  if (exists) {
    return;
  }

  // Clients cannot self-issue 'verified' receipts — enforce rules invariant defensively.
  const safeStatus =
    normalized.status === "simulated" ? "simulated" : "pending_verification";

  const payload: Record<string, unknown> = {
    id: safeId,
    userId: safeUid,
    invoiceNumber: normalized.invoiceNumber.slice(0, 48),
    planId: normalized.planId,
    planName: normalized.planName.slice(0, 64),
    amountInr: Math.max(0, Math.min(1000, Math.round(normalized.amountInr))),
    currency: "INR",
    status: safeStatus,
    paymentMethodLabel: normalized.paymentMethodLabel.slice(0, 48),
    payeeName: normalized.payeeName.slice(0, 80),
    issuedAt: normalized.issuedAt.slice(0, MAX_TIMESTAMP_LENGTH),
    periodStart: normalized.periodStart.slice(0, MAX_TIMESTAMP_LENGTH),
    periodEnd: normalized.periodEnd.slice(0, MAX_TIMESTAMP_LENGTH),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (normalized.referenceCode) {
    payload.referenceCode = normalized.referenceCode.slice(0, 64);
  }
  if (normalized.upiId) {
    payload.upiId = normalized.upiId.slice(0, 96);
  }
  if (normalized.note) {
    payload.note = normalized.note.slice(0, 200);
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

