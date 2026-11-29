
const CACHE_NAME = "qesmetna-v2";

// تثبيت خدمة المنصة
self.addEventListener("install", function(event) {
    self.skipWaiting();
});

// تفعيل الخدمة وتنظيف التخزين القديم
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

// التعامل مع طلبات الموقع
self.addEventListener("fetch", function(event) {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(event.request, {
            cache: "no-store"
        }).catch(function() {
            return caches.match(event.request);
        })
    );
});

// استقبال إشعارات الجهاز
self.addEventListener("push", function(event) {
    var data = {};

    if (event.data) {
        try {
            data = event.data.json();
        } catch (error) {
            data = {
                body: event.data.text()
            };
        }
    }

    var title = data.title || "قسمتنا 🌹";

    var options = {
        body: data.body || "لديك إشعار جديد من منصة قسمتنا",
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        data: {
            url: data.url || "./"
        }
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// فتح المنصة عند الضغط على الإشعار
self.addEventListener("notificationclick", function(event) {
    event.notification.close();

    var targetUrl = new URL(
        event.notification.data.url || "./",
        self.location.origin
    ).href;

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(function(clientList) {
            for (var client of clientList) {
                if (client.url === targetUrl && "focus" in client) {
                    return client.focus();
                }
            }

            return self.clients.openWindow(targetUrl);
        })
    );
});
