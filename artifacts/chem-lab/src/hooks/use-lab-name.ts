import { useState, useCallback, useEffect } from "react";

const LS_KEY = "vcl-lab-name";
const DEFAULT_NAME = "Valyris Systems";

let _current: string = (() => {
  try { return localStorage.getItem(LS_KEY) ?? DEFAULT_NAME; } catch { return DEFAULT_NAME; }
})();

const _subscribers = new Set<(name: string) => void>();

function _notifyAll(name: string) {
  _subscribers.forEach(fn => fn(name));
}

export function useLabName() {
  const [labName, setLabNameState] = useState(_current);

  useEffect(() => {
    _subscribers.add(setLabNameState);
    return () => { _subscribers.delete(setLabNameState); };
  }, []);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === LS_KEY) {
        const val = e.newValue ?? DEFAULT_NAME;
        _current = val;
        _notifyAll(val);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLabName = useCallback((name: string) => {
    const trimmed = name.trim() || DEFAULT_NAME;
    _current = trimmed;
    try { localStorage.setItem(LS_KEY, trimmed); } catch {}
    _notifyAll(trimmed);
  }, []);

  return { labName, setLabName };
}
