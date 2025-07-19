// Service Worker for WebLLM model caching
const CACHE_NAME = 'webllm-model-cache-v2';

self.addEventListener('install', (event) => {
  console.log('WebLLM Service Worker installing...');
  self.skipWaiting(); // Activate immediately
});

self.addEventListener('activate', (event) => {
  console.log('WebLLM Service Worker activated');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      return self.clients.claim(); // Take control immediately
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  
  // Cache all WebLLM related requests (HuggingFace model files, WASM, etc.)
  if (url.includes('huggingface.co') || 
      url.includes('mlc-ai') || 
      url.includes('.wasm') ||
      url.includes('.bin') ||
      url.includes('tokenizer') ||
      url.includes('config.json')) {
    
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            console.log('Service Worker: Serving cached file:', url);
            return cachedResponse;
          }
          
          // Not in cache, fetch and cache it
          console.log('Service Worker: Fetching and caching:', url);
          return fetch(event.request).then((response) => {
            // Only cache successful responses
            if (response.status === 200) {
              const responseClone = response.clone();
              cache.put(event.request, responseClone);
              console.log('Service Worker: Cached:', url);
            }
            return response;
          }).catch((error) => {
            console.error('Service Worker: Fetch failed for:', url, error);
            throw error;
          });
        });
      })
    );
  }
});

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_MODEL') {
    const modelId = event.data.modelId;
    console.log('Service Worker: Received request to cache model:', modelId);
    
    // We can't pre-cache without knowing exact URLs, but we're ready to cache when requests come
    event.ports[0].postMessage({ success: true, message: 'Ready to cache model files' });
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.delete(CACHE_NAME).then(() => {
      console.log('Service Worker: Cache cleared');
      event.ports[0].postMessage({ success: true, message: 'Cache cleared' });
    });
  }
});