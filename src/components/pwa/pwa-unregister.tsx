"use client";

import { useEffect } from "react";

export function PwaUnregister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.getRegistration().then((registration) => {
      return registration?.unregister();
    }).catch((error: unknown) => {
      console.error("Unable to unregister the SOWA Academy service worker:", error);
    });
  }, []);

  return null;
}
