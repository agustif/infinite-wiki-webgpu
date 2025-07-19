// Service Worker for aggressive model caching
const CACHE_NAME = 'webllm-model-cache-v1';
const MODEL_BASE_URL = 'https://huggingface.co/mlc-ai/';

// Model files that need to be cached
const MODEL_FILES = [
  // These are the typical files for a WebLLM model
  'Qwen2-0.5B-Instruct-q4f16_1-MLC/resolve/main/params_shard_0.bin',
  'Qwen2-0.5B-Instruct-q4f16_1-MLC/resolve/main/params_shard_1.bin',
  'Qwen2-0.5B-Instruct-q4f16_1-MLC/resolve/main/mlc-chat-config.json',
  'Qwen2-0.5B-Instruct-q4f16_1-MLC/resolve/main/tokenizer.json',
  'Qwen2-0.5B-Instruct-q4f16_1-MLC/resolve/main/tokenizer_config.json',
];

self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Service Worker: Caching model files...');
      // Pre-cache critical model files
      return cache.addAll(MODEL_FILES.map(file => MODEL_BASE_URL + file));
    }).catch(error => {
      console.warn('Service Worker: Failed to cache some model files:', error);
    })
  );
});

self.addEventListener('fetch', (event) => {
  // Intercept requests to model files
  if (event.request.url.includes('huggingface.co/mlc-ai/')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          console.log('Service Worker: Serving cached model file:', event.request.url);
          return response;
        }
        
        // If not in cache, fetch and cache it
        return fetch(event.request).then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker activated');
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
    })
  );
});