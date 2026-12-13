'use strict';
const MANIFEST = 'flutter-app-manifest';
const TEMP = 'flutter-temp-cache';
const CACHE_NAME = 'flutter-app-cache';

const RESOURCES = {"flutter_bootstrap.js": "ea03624de46d2bc500b40987d2cd11ea",
"version.json": "38e7157df4e543afc1655cd8b6a505bf",
"index.html": "06c3a4af014f04978be4f2932bac9528",
"/": "06c3a4af014f04978be4f2932bac9528",
"main.dart.js": "6738d34b8c3c78b0cbd89dda9a3b2757",
"flutter.js": "4b2350e14c6650ba82871f60906437ea",
"favicon.png": "9f9566f42efc4bf19fbeb8f10aa7faad",
"icons/Icon-192.png": "a99e250b30a9d99e435f24b97ccfc05a",
"icons/Icon-maskable-192.png": "a99e250b30a9d99e435f24b97ccfc05a",
"icons/Icon-maskable-512.png": "7ece1955633935875d8f341f8b28b692",
"icons/Icon-512.png": "7ece1955633935875d8f341f8b28b692",
"manifest.json": "5821be5f082f23e24da3da076967d4cf",
"assets/AssetManifest.json": "43c4da2e6ff1927cfd84d698c8767f22",
"assets/NOTICES": "ad95d5c06c83f11a68faa8d16178b340",
"assets/FontManifest.json": "dc3d03800ccca4601324923c0b1d6d57",
"assets/AssetManifest.bin.json": "48e88b79bc6655bae843786c72c3ff9b",
"assets/packages/cupertino_icons/assets/CupertinoIcons.ttf": "b93248a553f9e8bc17f1065929d5934b",
"assets/shaders/ink_sparkle.frag": "ecc85a2e95f5e9f53123dcaf8cb9b6ce",
"assets/AssetManifest.bin": "d168fb6a096522b733352f4c87d1fae5",
"assets/fonts/MaterialIcons-Regular.otf": "e7069dfd19b331be16bed984668fe080",
"assets/assets/images/vintage_passport_stamp.png": "88bcab80242baf03a90ab319e5ebfa8f",
"assets/assets/images/onboarding1.png": "6eef1c23c534bb6a4f80ca60cb93cf4b",
"assets/assets/images/onboarding3.png": "35592e894a55a0d7450d7fbb66139f6b",
"assets/assets/images/onboarding2.png": "5e4674c7e7a183d037043bd69799b4cd",
"assets/assets/images/Santorini_Greece_white_buildings_blue_domes_null_1763050511861.jpg": "6ccb13c9fac2c9ddb7d6096a88103df9",
"assets/assets/images/Kyoto_Japan_traditional_temple_null_1763050513718.jpg": "263f2a40980896a55c9aa27fa1d00550",
"assets/assets/images/Iceland_landscape_northern_lights_null_1763050515394.jpg": "efc470f3f22e021138532bc9a33c7c37",
"assets/assets/images/Machu_Picchu_Peru_ancient_ruins_null_1763050514532.jpg": "56aec8b2af27153337c78a3a2c8547e1",
"assets/assets/images/Swiss_Alps_mountains_snow_null_1763050516475.jpg": "156aaed7b7cedf726f7d48ef10c0fc3a",
"assets/assets/images/Whimsical_Travel_Landscape2.png": "af747431db6758170778e168a3984f53",
"assets/assets/images/Global_Geometric_Adventure.png": "452ffaef6a0862efd703c9b7fd9aa3c0",
"assets/assets/images/Bali_Indonesia_tropical_temple_null_1763050512830.jpg": "f92e95ace9004f5db790bbcbd8d286d6",
"assets/assets/icons/ticket.png": "fd5b7ce765050f95a4a085eb036f47d1",
"assets/assets/icons/awe_icon.png": "bc5fab031c40623ddcbdaeee88b9bab1",
"assets/assets/icons/google_logo.png": "003459e5cedb40f024e2f569920bae68",
"assets/assets/icons/dreamflow_icon.jpg": "93555facc5e571f98dc4ed7f623ad951",
"assets/assets/icons/awe_foreground.png": "432d8f7514ca6efec0ea7c8099894a06",
"assets/assets/animations/shoe_walking.json": "9861d9a0674a468f7164a884e076a598",
"assets/assets/animations/world_map_ping.json": "9751883e55ca476d794d07e817bd1be1",
"assets/assets/animations/camping_car.json": "05851328c8af3ed7894a55c0d033658a",
"assets/assets/animations/shoe_walk.json": "cb2b6d4fbe3a16c19f6a4e2a0b597180",
"assets/assets/animations/camping_scene.json": "500d60cf74876987722e9a390dbea775",
"canvaskit/skwasm.js": "ac0f73826b925320a1e9b0d3fd7da61c",
"canvaskit/skwasm.js.symbols": "96263e00e3c9bd9cd878ead867c04f3c",
"canvaskit/canvaskit.js.symbols": "efc2cd87d1ff6c586b7d4c7083063a40",
"canvaskit/skwasm.wasm": "828c26a0b1cc8eb1adacbdd0c5e8bcfa",
"canvaskit/chromium/canvaskit.js.symbols": "e115ddcfad5f5b98a90e389433606502",
"canvaskit/chromium/canvaskit.js": "b7ba6d908089f706772b2007c37e6da4",
"canvaskit/chromium/canvaskit.wasm": "ea5ab288728f7200f398f60089048b48",
"canvaskit/canvaskit.js": "26eef3024dbc64886b7f48e1b6fb05cf",
"canvaskit/canvaskit.wasm": "e7602c687313cfac5f495c5eac2fb324",
"canvaskit/skwasm.worker.js": "89990e8c92bcb123999aa81f7e203b1c"};
// The application shell files that are downloaded before a service worker can
// start.
const CORE = ["main.dart.js",
"index.html",
"flutter_bootstrap.js",
"assets/AssetManifest.bin.json",
"assets/FontManifest.json"];

// During install, the TEMP cache is populated with the application shell files.
self.addEventListener("install", (event) => {
  self.skipWaiting();
  return event.waitUntil(
    caches.open(TEMP).then((cache) => {
      return cache.addAll(
        CORE.map((value) => new Request(value, {'cache': 'reload'})));
    })
  );
});
// During activate, the cache is populated with the temp files downloaded in
// install. If this service worker is upgrading from one with a saved
// MANIFEST, then use this to retain unchanged resource files.
self.addEventListener("activate", function(event) {
  return event.waitUntil(async function() {
    try {
      var contentCache = await caches.open(CACHE_NAME);
      var tempCache = await caches.open(TEMP);
      var manifestCache = await caches.open(MANIFEST);
      var manifest = await manifestCache.match('manifest');
      // When there is no prior manifest, clear the entire cache.
      if (!manifest) {
        await caches.delete(CACHE_NAME);
        contentCache = await caches.open(CACHE_NAME);
        for (var request of await tempCache.keys()) {
          var response = await tempCache.match(request);
          await contentCache.put(request, response);
        }
        await caches.delete(TEMP);
        // Save the manifest to make future upgrades efficient.
        await manifestCache.put('manifest', new Response(JSON.stringify(RESOURCES)));
        // Claim client to enable caching on first launch
        self.clients.claim();
        return;
      }
      var oldManifest = await manifest.json();
      var origin = self.location.origin;
      for (var request of await contentCache.keys()) {
        var key = request.url.substring(origin.length + 1);
        if (key == "") {
          key = "/";
        }
        // If a resource from the old manifest is not in the new cache, or if
        // the MD5 sum has changed, delete it. Otherwise the resource is left
        // in the cache and can be reused by the new service worker.
        if (!RESOURCES[key] || RESOURCES[key] != oldManifest[key]) {
          await contentCache.delete(request);
        }
      }
      // Populate the cache with the app shell TEMP files, potentially overwriting
      // cache files preserved above.
      for (var request of await tempCache.keys()) {
        var response = await tempCache.match(request);
        await contentCache.put(request, response);
      }
      await caches.delete(TEMP);
      // Save the manifest to make future upgrades efficient.
      await manifestCache.put('manifest', new Response(JSON.stringify(RESOURCES)));
      // Claim client to enable caching on first launch
      self.clients.claim();
      return;
    } catch (err) {
      // On an unhandled exception the state of the cache cannot be guaranteed.
      console.error('Failed to upgrade service worker: ' + err);
      await caches.delete(CACHE_NAME);
      await caches.delete(TEMP);
      await caches.delete(MANIFEST);
    }
  }());
});
// The fetch handler redirects requests for RESOURCE files to the service
// worker cache.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== 'GET') {
    return;
  }
  var origin = self.location.origin;
  var key = event.request.url.substring(origin.length + 1);
  // Redirect URLs to the index.html
  if (key.indexOf('?v=') != -1) {
    key = key.split('?v=')[0];
  }
  if (event.request.url == origin || event.request.url.startsWith(origin + '/#') || key == '') {
    key = '/';
  }
  // If the URL is not the RESOURCE list then return to signal that the
  // browser should take over.
  if (!RESOURCES[key]) {
    return;
  }
  // If the URL is the index.html, perform an online-first request.
  if (key == '/') {
    return onlineFirst(event);
  }
  event.respondWith(caches.open(CACHE_NAME)
    .then((cache) =>  {
      return cache.match(event.request).then((response) => {
        // Either respond with the cached resource, or perform a fetch and
        // lazily populate the cache only if the resource was successfully fetched.
        return response || fetch(event.request).then((response) => {
          if (response && Boolean(response.ok)) {
            cache.put(event.request, response.clone());
          }
          return response;
        });
      })
    })
  );
});
self.addEventListener('message', (event) => {
  // SkipWaiting can be used to immediately activate a waiting service worker.
  // This will also require a page refresh triggered by the main worker.
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
    return;
  }
  if (event.data === 'downloadOffline') {
    downloadOffline();
    return;
  }
});
// Download offline will check the RESOURCES for all files not in the cache
// and populate them.
async function downloadOffline() {
  var resources = [];
  var contentCache = await caches.open(CACHE_NAME);
  var currentContent = {};
  for (var request of await contentCache.keys()) {
    var key = request.url.substring(origin.length + 1);
    if (key == "") {
      key = "/";
    }
    currentContent[key] = true;
  }
  for (var resourceKey of Object.keys(RESOURCES)) {
    if (!currentContent[resourceKey]) {
      resources.push(resourceKey);
    }
  }
  return contentCache.addAll(resources);
}
// Attempt to download the resource online before falling back to
// the offline cache.
function onlineFirst(event) {
  return event.respondWith(
    fetch(event.request).then((response) => {
      return caches.open(CACHE_NAME).then((cache) => {
        cache.put(event.request, response.clone());
        return response;
      });
    }).catch((error) => {
      return caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((response) => {
          if (response != null) {
            return response;
          }
          throw error;
        });
      });
    })
  );
}
