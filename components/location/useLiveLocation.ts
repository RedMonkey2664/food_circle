'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type LivePosition = { lat: number; lng: number; accuracy: number };
export type LiveStatus = 'off' | 'finding' | 'on' | 'denied' | 'unavailable' | 'unsupported';

/**
 * Live location, only after an explicit tap (CLAUDE.md: never request precise location
 * unprompted). The position lives in memory on this device: never stored, never sent anywhere
 * except a "Skoop here" lookup the person asks for. Watching pauses while the app is hidden
 * (saves battery) and stops when the component unmounts.
 */
export function useLiveLocation() {
  const [status, setStatus] = useState<LiveStatus>('off');
  const [position, setPosition] = useState<LivePosition | null>(null);
  const watchId = useRef<number | null>(null);
  const wanted = useRef(false);
  const hasFix = useRef(false);

  const clear = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  const watch = useCallback(() => {
    clear();
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        hasFix.current = true;
        setPosition({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
        });
        setStatus('on');
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) {
          wanted.current = false;
          hasFix.current = false;
          clear();
          setPosition(null);
          setStatus('denied');
        } else if (!hasFix.current) {
          // Nothing yet (indoors, GPS warming up): say so, keep listening.
          setStatus('unavailable');
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }, [clear]);

  const start = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unsupported');
      return;
    }
    wanted.current = true;
    hasFix.current = false;
    setStatus('finding');
    watch();
  }, [watch]);

  const stop = useCallback(() => {
    wanted.current = false;
    hasFix.current = false;
    clear();
    setPosition(null);
    setStatus('off');
  }, [clear]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) clear();
      else if (wanted.current) watch();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clear();
    };
  }, [clear, watch]);

  return { status, position, start, stop };
}

/** One reading, for screens that don't need to follow you (the log screen). */
export function locateOnce(): Promise<LivePosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}
