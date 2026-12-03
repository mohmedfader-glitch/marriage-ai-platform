// service-worker.js
// منصة قسمتنا - Service Worker لدعم الإشعارات على الموبايل والكمبيوتر

const CACHE_NAME = "qesmetna-v1";
const STATIC_ASSETS = [
    "./",
    "./index.html",
    "./icon-192.png",
    "./icon-512.png",
    "./manifest.json"
];

// ============ تثبيت Service Worker ============
self.addEventListener("install", function(event) {
    console.log("[SW] Installing...");
    self.skipWaiting();
    
    event.waitUntil(
        caches.open(CACHE_NAME).then(function(cache) {
            return cache.addAll(STATIC_ASSETS).catch(function(err) {
                console.warn("[SW] بعض الملفات لم تُخزن:", err);
            });
        })
    );
});

// ============ تفعيل Service Worker ============
self.addEventListener("activate", function(event) {
    console.log("[SW] Activating...");
    event.waitUntil(
        Promise.all([
            self.clients.claim(),
            // حذف الكاش القديم
            caches.keys().then(function(cacheNames) {
                return Promise.all(
                    cacheNames.map(function(cacheName) {
                        if (cacheName !== CACHE_NAME) {
                            console.log("[SW] Deleting old cache:", cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
        ])
    );
});

// ============ استقبال إشعارات Push من الخادم ============
self.addEventListener("push", function(event) {
    console.log("[SW] Push received");
    
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (e) {
        try {
            data = { body: event.data ? event.data.text() : "لديك إشعار جديد" };
        } catch (e2) {
            data = { title: "قسمتنا 🌹", body: "لديك إشعار جديد" };
        }
    }
    
    const title = data.title || "قسمتنا 🌹";
    const options = {
        body: data.body || "لديك إشعار جديد من منصة قسمتنا",
        icon: data.icon || "./icon-192.png",
        badge: "./icon-192.png",
        tag: data.tag || "qesmetna-notification",
        renotify: true,
        requireInteraction: false,
        vibrate: [200, 100, 200],
        data: {
            url: data.url || "/",
            dateOfArrival: Date.now()
        },
        actions: [
            {
                action: "open",
                title: "فتح المنصة"
            },
            {
                action: "close",
                title: "إغلاق"
            }
        ]
    };
    
    event.waitUntil(self.registration.showNotification(title, options));
});

// ============ عند الضغط على الإشعار ============
self.addEventListener("notificationclick", function(event) {
    console.log("[SW] Notification clicked:", event.action);
    event.notification.close();
    
    // لو المستخدم ضغط "إغلاق"
    if (event.action === "close") {
        return;
    }
    
    const urlToOpen = (event.notification.data && event.notification.data.url) || "/";
    
    event.waitUntil(
        clients.matchAll({ 
            type: "window", 
            includeUncontrolled: true 
        }).then(function(clientList) {
            // لو الصفحة مفتوحة، ركز عليها
            for (const client of clientList) {
                if (client.url.indexOf(urlToOpen) !== -1 && "focus" in client) {
                    return client.focus();
                }
            }
            // لو مش مفتوحة، افتح واحدة جديدة
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

// ============ عند إغلاق الإشعار ============
self.addEventListener("notificationclose", function(event) {
    console.log("[SW] Notification closed");
});

// ============ استقبال رسائل من الصفحة الرئيسية ============
self.addEventListener("message", function(event) {
    console.log("[SW] Message received:", event.data);
    
    if (!event.data) return;
    
    // لو الصفحة بعتت رسالة لعرض إشعار
    if (event.data.type === "SHOW_NOTIFICATION") {
        const title = event.data.title || "قسمتنا 🌹";
        const options = {
            body: event.data.body || "لديك إشعار جديد",
            icon: event.data.icon || "./icon-192.png",
            badge: "./icon-192.png",
            tag: event.data.tag || "qesmetna-message",
            data: {
                url: event.data.url || "/"
            }
        };
        
        event.waitUntil(self.registration.showNotification(title, options));
    }
    
    // لو الصفحة عايزة تتخطى الانتظار
    if (event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

// ============ استراتيجية الجلب (Fetch) ============
// نستخدم Network First عشان دايماً نجيب أحدث نسخة من السيرفر
self.addEventListener("fetch", function(event) {
    // نتجاهل الطلبات اللي مش HTTP/HTTPS
    if (!event.request.url.startsWith("http")) return;
    
    // نتجاهل طلبات Supabase و Google APIs (ما نكاشهاش)
    if (
        event.request.url.includes("supabase.co") ||
        event.request.url.includes("googleapis.com") ||
        event.request.url.includes("google.com") ||
        event.request.url.includes("tailwindcss.com") ||
        event.request.url.includes("jsdelivr.net") ||
        event.request.url.includes("wa.me")
    ) {
        return;
    }
    
    // للطلبات العادية: Network First مع fallback للكاش
    event.respondWith(
        fetch(event.request)
            .then(function(response) {
                // نخزن نسخة في الكاش لو الرد سليم
                if (response && response.status === 200 && response.type === "basic") {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then(function(cache) {
                        cache.put(event.request, responseClone);
                    }).catch(function() {});
                }
                return response;
            })
            .catch(function() {
                // لو النت قطع، نجيب من الكاش
                return caches.match(event.request).then(function(cachedResponse) {
                    if (cachedResponse) {
                        return cachedResponse;
                    }
                    // لو مش موجود في الكاش، نرجع صفحة الأوفلاين
                    if (event.request.mode === "navigate") {
                        return caches.match("./index.html");
                    }
                });
            })
    );
});

// ============ إشعارات دورية (اختياري) ============
self.addEventListener("periodicsync", function(event) {
    if (event.tag === "qesmetna-check-updates") {
        console.log("[SW] Periodic sync triggered");
    }
});

console.log("[SW] Service Worker loaded successfully");
