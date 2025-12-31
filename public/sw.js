// mon-projet/public/sw.js
/* eslint-disable no-restricted-globals */
self.importScripts(
  "https://storage.googleapis.com/workbox-cdn/releases/6.5.4/workbox-sw.js"
);

if (self.workbox) {
  console.log("✅ Workbox chargé");

  const { precaching, routing, strategies, expiration } = self.workbox;

  // ---- Pré-cache les fichiers générés au build ----
  const validEntries = self.__WB_MANIFEST
    ? self.__WB_MANIFEST.filter(
        (entry) =>
          !entry.url.includes("app-build-manifest") &&
          !entry.url.includes("build-manifest")
      )
    : [];

  precaching.precacheAndRoute(validEntries);

  // ---- Cache des images ----
  routing.registerRoute(
  ({ request }) => request.destination === "image",
  new strategies.CacheFirst({
    cacheName: "images-cache",
    plugins: [
      new expiration.ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);



  // ✅ Push notifications
  self.addEventListener("push", (event) => {
    if (!event.data) return;
    const data = event.data.json();
    const title = data.title || "Nouvelle notification";
    const icon = data.icon || "/icons/icon-192x192.png";
    const badge = data.badge || "/icons/icon-192x192.png";
    const url = data.url || "/";

    const options = {
      body: data.body || "",
      icon,
      badge,
      data: { url },
      silent: false,
    };

    event.waitUntil(self.registration.showNotification(title, options));
  });

  // ✅ Clic sur la notification → ouvre la page
  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = event.notification.data?.url || "/";
    event.waitUntil(clients.openWindow(url));
  });
} else {
  console.error("❌ Workbox non chargé");
}

// ✅ ---- AJOUT POUR GÉRER LES MISES À JOUR DU SERVICE WORKER ----

// Permet de forcer l'activation immédiate du nouveau SW
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Force le nouveau SW à prendre le contrôle de toutes les pages ouvertes
self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});