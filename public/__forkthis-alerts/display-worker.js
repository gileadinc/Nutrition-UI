/* This worker only handles clicks on opt-in, open-app alerts.
 * Limited scope, no cache/fetch handler, no push subscription or payload. */
self.addEventListener('notificationclick', (event) => {
  if (event.notification.tag !== 'forkthis-reminder') return
  event.notification.close()
  event.waitUntil((async () => {
    const target = new URL('/you/notifications', self.location.origin)
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const inbox = pages.find((page) => page.url === target.href)
    if (inbox) return inbox.focus()
    return self.clients.openWindow(target.href)
  })())
})
