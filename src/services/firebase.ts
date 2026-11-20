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
  serverTimestamp,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import { JournalEntry, JournalTemplate, JournalCategory } from "../types";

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
    if (isWebSocketCloseError(event.reason)) {
      handleWebSocketCloseEvent(event, event.reason);
    }
  });

  window.addEventListener("error", (event: ErrorEvent) => {
    if (isWebSocketCloseError(event.error ?? event.message)) {
      handleWebSocketCloseEvent(event, event.error ?? event.message);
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
  if (!hasHealthyNetworkConnection()) {
    return;
  }
  try {
    await enableNetwork(db);
    currentConnectionState = "connected";
  } catch (error) {
    if (isWebSocketCloseError(error)) {
      handleWebSocketCloseEvent(undefined, error);
      return;
    }
    if (isNetworkOrOfflineError(error)) {
      currentConnectionState = "offline";
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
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
  if (!hasHealthyNetworkConnection()) {
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    currentConnectionState = "connected";
  } catch (error) {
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
  const entriesPath = `users/${userId}/entries`;
  const entriesRef = collection(db, "users", userId, "entries");
  const q = query(entriesRef, where("userId", "==", userId));

  return onSnapshot(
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
  );
}

export async function saveUserEntryToFirestore(
  userId: string,
  entry: JournalEntry
) {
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

export async function updateUserEntrySummaryInFirestore(
  userId: string,
  entry: JournalEntry,
  summary: string
) {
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
  const path = `users/${userId}/templates`;
  const templatesRef = collection(db, "users", userId, "templates");
  const q = query(templatesRef, where("userId", "==", userId));

  return onSnapshot(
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
  );
}

export async function saveUserTemplatesToFirestore(
  userId: string,
  templates: JournalTemplate[]
) {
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
