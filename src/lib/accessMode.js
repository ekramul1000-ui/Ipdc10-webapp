// Access mode store: which PIN unlocked the app this browser session.
// 'none'  – nothing unlocked yet (gate is showing)
// 'unit'  – a unit PIN was entered: only unit options work, the menu is locked
// 'admin' – the admin PIN was entered: the menu works and all units are unlocked
//
// This is in-memory only: it does NOT persist across page reloads, so the menu
// re-locks and the PIN gate reappears each time the app is opened. The menu
// stays unlocked only within a single session (no reload), which is the
// intended "locked by default" behaviour.
import { useSyncExternalStore } from 'react';

let mode = 'none';
const listeners = new Set();

export function getAccessMode() {
  return mode;
}

export function setAccessMode(next) {
  mode = next;
  listeners.forEach((fn) => fn());
}

export function subscribeAccessMode(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useAccessMode() {
  return useSyncExternalStore(subscribeAccessMode, getAccessMode);
}