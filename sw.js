/* Нужен только для того, чтобы сайт можно было установить на телефон как приложение.
   Ничего не кэширует: всё всегда грузится свежим с сайта, как и раньше. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* сеть как обычно */ });
