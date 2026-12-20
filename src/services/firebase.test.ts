import { describe, expect, it, vi, afterEach } from "vitest";
import {
  CloudOfflineError,
  OperationType,
  attachSilentWebSocketCloseHandler,
  getFirebaseConnectionState,
  handleFirestoreError,
  handleWebSocketCloseEvent,
  isCloudOfflineError,
  isFirestoreHealthy,
  isFirestoreInternalAssertionError,
  isNetworkOrOfflineError,
  isWebSocketCloseError,
  isWebSocketOpen,
  markFirestoreAssertionTripped,
  resetFirestoreHealthForTest,
  subscribeFirestoreAssertionFailure,
} from "./firebase";

describe("Firebase offline, WebSocket, & permission error classification", () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__FIREBASE_DEBUG__;
    resetFirestoreHealthForTest();
    vi.restoreAllMocks();
  });

  it("checks WebSocket open state explicitly before reading or handling close events", () => {
    expect(isWebSocketOpen(null)).toBe(false);
    expect(isWebSocketOpen({ readyState: 0 })).toBe(false);
    expect(isWebSocketOpen({ readyState: 3 })).toBe(false);
    expect(isWebSocketOpen({ readyState: 1 })).toBe(true);
  });

  it("prevents WebSocket close events from bubbling and logs only in debug mode", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const preventDefault = vi.fn();
    const stopPropagation = vi.fn();
    const stopImmediatePropagation = vi.fn();
    const closeEvt = {
      type: "close",
      code: 1006,
      wasClean: false,
      reason: "WebSocket closed without opened.",
      preventDefault,
      stopPropagation,
      stopImmediatePropagation,
    };

    // Non-debug mode: silent, stops propagation, sets offline
    handleWebSocketCloseEvent(closeEvt, undefined, false);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(stopImmediatePropagation).toHaveBeenCalledTimes(1);
    expect(getFirebaseConnectionState()).toBe("offline");
    expect(debugSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();

    // Debug mode enabled: logs via console.debug without console.error
    (globalThis as Record<string, unknown>).__FIREBASE_DEBUG__ = true;
    handleWebSocketCloseEvent(closeEvt);
    expect(debugSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("identifies 'WebSocket closed without opened.' and attaches a silent close handler", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const wsErr = new Error("WebSocket closed without opened.");
    expect(isWebSocketCloseError(wsErr)).toBe(true);
    expect(isNetworkOrOfflineError(wsErr)).toBe(true);
    expect(isCloudOfflineError(wsErr)).toBe(true);

    const listeners: Record<string, ((event: any) => void)[]> = {};
    const mockSocket = {
      readyState: 0,
      addEventListener: (type: string, fn: (event: any) => void) => {
        listeners[type] = listeners[type] || [];
        listeners[type].push(fn);
      },
      removeEventListener: (type: string, fn: (event: any) => void) => {
        listeners[type] = (listeners[type] || []).filter((l) => l !== fn);
      },
    };

    const detach = attachSilentWebSocketCloseHandler(mockSocket, false);
    const preventDefault = vi.fn();
    const stopPropagation = vi.fn();
    expect(() => listeners.error?.[0]?.(new Event("error"))).not.toThrow();
    expect(() =>
      listeners.close?.[0]?.({ wasClean: false, preventDefault, stopPropagation })
    ).not.toThrow();
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(debugSpy).not.toHaveBeenCalled();
    expect(getFirebaseConnectionState()).toBe("offline");

    detach();
    expect(listeners.close).toHaveLength(0);
    expect(listeners.error).toHaveLength(0);
  });

  it("classifies network, offline, and auth token failures as transient offline errors", () => {
    expect(isNetworkOrOfflineError(new CloudOfflineError())).toBe(true);
    expect(
      isCloudOfflineError(
        Object.assign(new Error("Firebase: Error (auth/network-request-failed)."), {
          code: "auth/network-request-failed",
        })
      )
    ).toBe(true);
    expect(
      isCloudOfflineError(
        new Error("Failed to get document because the client is offline.")
      )
    ).toBe(true);
    expect(
      isCloudOfflineError(
        new Error(
          "[code=unknown]: Fetching auth token failed: Firebase: Error (auth/network-request-failed)."
        )
      )
    ).toBe(true);
    expect(
      isCloudOfflineError(
        Object.assign(new Error("Service unavailable"), { code: "unavailable" })
      )
    ).toBe(true);
  });

  it("does not misclassify genuine permission errors as offline errors", () => {
    const permErr = Object.assign(
      new Error("Missing or insufficient permissions."),
      { code: "permission-denied" }
    );
    expect(isWebSocketCloseError(permErr)).toBe(false);
    expect(isNetworkOrOfflineError(permErr)).toBe(false);
    expect(isCloudOfflineError(permErr)).toBe(false);
  });

  it("throws CloudOfflineError without logging Firestore Error JSON when client is offline or WebSocket closes", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const offlineErr = new Error(
      "Failed to get document because the client is offline."
    );
    const wsErr = new Error("WebSocket closed without opened.");

    expect(() =>
      handleFirestoreError(offlineErr, OperationType.GET, "users/test-uid")
    ).toThrow(CloudOfflineError);
    expect(() =>
      handleFirestoreError(wsErr, OperationType.GET, "users/test-uid")
    ).toThrow(CloudOfflineError);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("logs structured Firestore Error JSON and throws for genuine permission errors", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const permErr = Object.assign(
      new Error("Missing or insufficient permissions."),
      { code: "permission-denied" }
    );

    let thrownMessage = "";
    try {
      handleFirestoreError(permErr, OperationType.GET, "users/test-uid");
    } catch (e) {
      thrownMessage = e instanceof Error ? e.message : String(e);
    }

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(thrownMessage);
    expect(parsed.error).toBe("Missing or insufficient permissions.");
    expect(parsed.operationType).toBe("get");
    expect(parsed.path).toBe("users/test-uid");
    expect(parsed).toHaveProperty("authInfo");
  });

  it("detects and contains Firestore internal assertion failures (ca9 / b815) as safe offline fallback", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const ca9Err = new Error(
      'FIRESTORE (12.17.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: ca9) CONTEXT: {"M":-1,"targetId":1006}'
    );
    const b815Err = new Error(
      'FIRESTORE (12.17.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)'
    );
    const permErr = Object.assign(
      new Error("Missing or insufficient permissions."),
      { code: "permission-denied" }
    );

    expect(isFirestoreInternalAssertionError(ca9Err)).toBe(true);
    expect(isFirestoreInternalAssertionError(b815Err)).toBe(true);
    expect(isFirestoreInternalAssertionError(permErr)).toBe(false);
    expect(isFirestoreHealthy()).toBe(true);

    const onTripped = vi.fn();
    const unsub = subscribeFirestoreAssertionFailure(onTripped);

    expect(() =>
      handleFirestoreError(ca9Err, OperationType.LIST, "users/test-uid/entries")
    ).toThrow(CloudOfflineError);

    expect(isFirestoreHealthy()).toBe(false);
    expect(getFirebaseConnectionState()).toBe("offline");
    expect(onTripped).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();

    // Subsequent assertion trips stay silent (no console spam)
    markFirestoreAssertionTripped(b815Err);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(onTripped).toHaveBeenCalledTimes(1);
    unsub();
  });
});
