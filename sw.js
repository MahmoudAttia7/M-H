/* ============================================
   M&H - Service Worker v9
============================================ */

const CACHE_NAME = 'mh-v9';
const IMAGE_CACHE = 'mh-img-v9';

// Core assets - cache on install
const CORE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/assets/images/logoo.png',
];

const FEATURED_IMAGES = [
    '/assets/images/Cream%20Parka%20on%20Dark%20Pedestal.png',
];

// Install - cache core assets immediately, images lazily
self.addEventListener('install', (event) => {
    event.waitUntil(
        Promise.all([
            caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)),
            caches.open(IMAGE_CACHE).then((cache) => cache.addAll(FEATURED_IMAGES))
        ])
    );
    self.skipWaiting();
});

// Activate - clean old caches and claim clients immediately
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((names) => 
            Promise.all(
                names.filter(n => (n.startsWith('overa-') || n.startsWith('mh-')) && n !== CACHE_NAME && n !== IMAGE_CACHE)
                     .map(n => caches.delete(n))
            )
        ).then(() => self.clients.claim())
    );
});

// Fetch strategy: Cache-first for everything (speed priority)
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    
    // Skip non-GET requests
    if (event.request.method !== 'GET') return;
    
    // Skip external requests (fonts, etc.)
    if (url.origin !== self.location.origin) return;
    
    // Cache images on demand so background downloads do not compete with page load.
    if (event.request.destination === 'image' || url.pathname.includes('/images/')) {
        event.respondWith(
            caches.open(IMAGE_CACHE).then(cache => 
                cache.match(event.request).then(cached => {
                    if (cached) return cached;
                    return fetch(event.request).then(response => {
                        if (response.ok) {
                            cache.put(event.request, response.clone());
                        }
                        return response;
                    });
                })
            )
        );
        return;
    }
    
    // HTML/JS/CSS: Stale-while-revalidate (fast + fresh)
    event.respondWith(
        caches.open(CACHE_NAME).then(cache => 
            cache.match(event.request).then(cached => {
                const fetchPromise = fetch(event.request).then(response => {
                    if (response.ok) {
                        cache.put(event.request, response.clone());
                    }
                    return response;
                }).catch((error) => {
                    if (cached) return cached;
                    throw error;
                });
                
                return cached || fetchPromise;
            })
        )
    );
});
