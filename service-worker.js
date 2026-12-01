
const CACHE_NAME = "qesmetna-v3";
const SITE_URL = "https://mohmedfader-glitch.github.io";
const APP_PATH = "/marriage-ai-platform/";

self.addEventListener("install", function(event) {
    self.skipWaiting();
});

self.addEventListener("activate", function(event) {
    event.waitUntil(
        (async function() {
            const keys = await caches.keys();

            await Promise.all(
                keys
                    .filter(function(key) {
                        return key !== CACHE_NAME;
                    })
                    .map(function(key) {
                        return caches.delete(key);
                    })
            );

            await self.clients.claim();
        })()
    );
});

self.addEventListener("fetch", function(event) {
    if (event.request.method !== "GET") {
        return;
    }

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(event.request, {
            cache: "no-store"
        }).catch(async function() {
            const cached = await caches.match(event.request);

            if (cached) {
                return cached;
            }

            throw new Error("Network unavailable");
        })
    );
});

// استقبال إشعارات الزوار وعرضها
self.addEventListener("push", function(event) {
    let data = {};

    if (event.data) {
        try {
            data = event.data.json();
        } catch (error) {
            data = {
                body: event.data.text()
            };
        }
    }

    const title = data.title || "قسمتنا 🌹";

    const options = {
        body: data.body || "لديك إشعار جديد من منصة قسمتنا",
        icon: SITE_URL + APP_PATH + "icon-192.png",
        badge: SITE_URL + APP_PATH + "icon-192.png",
        tag: "qesmetna-notification",
        renotify: true,
        data: {
            url: data.url || (SITE_URL + APP_PATH)
        }
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// فتح المنصة عند الضغط على الإشعار
self.addEventListener("notificationclick", function(event) {
    event.notification.close();

    const targetUrl = new URL(
        event.notification.data.url || APP_PATH,
        SITE_URL
    ).href;

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(async function(clientList) {
            for (const client of clientList) {
                if (
                    client.url === targetUrl &&
                    "focus" in client
                ) {
                    return client.focus();
                }
            }

            return self.clients.openWindow(targetUrl);
        })
    );
});
