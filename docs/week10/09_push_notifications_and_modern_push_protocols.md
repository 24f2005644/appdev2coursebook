# Push notifications and modern push protocols

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain how notifications reach a user whose tab is closed.
    - Describe the three parties: your server, the push service, and the browser's service worker.
    - Outline Web Push (VAPID, subscription), FCM and APNs.
    - Compare push on the web with push in native apps.

!!! prereq "Before you start"
    [Server-Sent Events](08_server_sent_events_sse.md) and the PWA section of [SPA architecture](../week7/04_spa_modern_web_architecture.md).

!!! question "Start with a problem"
    The export finishes after the student has closed the tab. Polling and SSE both need an open page, so the student never finds out.

    Push notifications reach the user even when your site isn't open.

---

## When the tab is closed

Polling, long polling, SSE and WebSockets all have one limit: **the page must be open**. When the user closes the tab, its JavaScript stops and its connections close, and your app can no longer reach them.

Yet people expect to hear about a new message, a shipped order or a passed build while doing something else. Getting there needs something that:

1. runs at the **browser or operating-system level**, not inside a page,
2. keeps a **connection open in the background** to a server that can deliver messages, and
3. can **wake up** your code to show a notification.

On the web, that's **service workers** plus the **Web Push** protocol. In native mobile apps, it's Google's **FCM** and Apple's **APNs**.

---

## Three parties

Every push system, web or native, has the same three parties:

```mermaid
sequenceDiagram
    participant S as Your server
    participant P as Push service<br/>(FCM / APNs / browser push)
    participant D as User's device or browser
    S->>P: 1. Send push message
    P->>D: 2. Deliver to the registered device
    D->>D: 3. Show notification<br/>(even if the page is closed)
```

The **push service** in the middle is run by the browser or phone maker: Google for Chrome and Android, Apple for Safari and iOS, Mozilla for Firefox. The browser or operating system keeps **one** background connection open to it, shared by every site and app on the device. Your server sends an HTTP request to the push service, and the service delivers it over that connection.

---

## Web Push — Browser-Based Push Notifications

Four pieces work together:

| Piece | Role |
| :--- | :--- |
| **Service Worker** | Background script that receives push events even when page is closed |
| **Push API** (`PushManager`) | Browser API to subscribe to push notifications |
| **Web Push Protocol** | IETF standard (RFC 8030) defining how app servers talk to push services |
| **VAPID** | Authentication standard (RFC 8292) for identifying your server to the push service |

---

### Step 1: Service Worker Registration

A **service worker** is a JavaScript file that the browser can run in the background, separately from any page. The browser starts it when there is something for it to do, such as an incoming push message, even if none of your pages is open.

```javascript
// In your main app JavaScript (e.g., app.js)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(registration => {
            console.log('Service Worker registered:', registration.scope);
        })
        .catch(err => {
            console.error('Service Worker registration failed:', err);
        });
}
```

The browser downloads and installs `/sw.js`. Service workers only work over HTTPS (or on `localhost` during development).

---

### Step 2: Subscribe to Push Notifications (Push API)

```javascript
// In your main app JavaScript — after service worker is registered
async function subscribeToPush() {
    const registration = await navigator.serviceWorker.ready;

    // Request permission from the user
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        console.log('Push permission denied');
        return;
    }

    // Subscribe using the Push API
    const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,          // Must be true — push must result in visible notification
        applicationServerKey: urlBase64ToUint8Array(PUBLIC_VAPID_KEY)  // Your server's public key
    });

    // Send subscription object to your server for storage
    await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription)
    });
}
```

The `subscription` object returned by `pushManager.subscribe()` contains:
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/dYp8Xz...",
  "keys": {
    "p256dh": "BNcRdreALRFXTkOOUHK...",
    "auth": "tBHItJI5SVYh..."
  }
}
```

- **`endpoint`** is the URL on the push service where your server sends messages for **this browser on this device**.
- **`keys`** are used to encrypt each message so that only this browser can read it.

Your server stores the subscription in the database against the user. A user with a phone and a laptop has two.

---

### Step 3: Your Server Sends a Push Message

When something happens, such as an export finishing, your server looks up the user's subscriptions and sends a message to each `endpoint`. The **pywebpush** library handles the encryption and VAPID signing. Run it in a Celery task, not in a web request:

```python
# Python — using pywebpush library
from pywebpush import webpush, WebPushException
import json
import os

def send_push_notification(subscription_info, message_data):
    try:
        webpush(
            subscription_info=subscription_info,  # The stored subscription object
            data=json.dumps(message_data),
            vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
            vapid_claims={
                "sub": "mailto:you@yourapp.com"
            }
        )
    except WebPushException as ex:
        print("Push failed:", ex)
        if ex.response is not None and ex.response.status_code in (404, 410):
            # the subscription no longer exists: delete it
            remove_subscription_from_db(subscription_info['endpoint'])

# Usage when a new chat message arrives:
user_subscriptions = db.get_push_subscriptions(user_id=42)
for sub in user_subscriptions:
    send_push_notification(sub, {
        "title": "New Message",
        "body": "Priya sent you a message",
        "icon": "/icon.png",
        "url": "/chat/priya"
    })
```

---

### Step 4: Service Worker Receives & Displays the Notification

The browser wakes your service worker and gives it a `push` event, even if no page of yours is open. Showing a notification is required: with `userVisibleOnly: true` you promised not to push silently.

```javascript
// sw.js — Service Worker file

// Fired when a push event arrives from the push service
self.addEventListener('push', function(event) {
    const data = event.data.json();  // Parse the payload

    const options = {
        body: data.body,
        icon: data.icon || '/default-icon.png',
        badge: '/badge.png',
        data: { url: data.url },      // Pass URL for click handling
        actions: [
            { action: 'open', title: 'Open' },
            { action: 'dismiss', title: 'Dismiss' }
        ],
        vibrate: [100, 50, 100],       // Vibration pattern (mobile)
        requireInteraction: false      // Auto-dismiss after a while
    };

    // waitUntil ensures the browser doesn't kill SW before notification shows
    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// Fired when the user clicks the notification
self.addEventListener('notificationclick', function(event) {
    event.notification.close();  // Close the notification

    const url = event.notification.data.url;

    event.waitUntil(
        clients.matchAll({ type: 'window' }).then(windowClients => {
            // If a window is already open, focus it and navigate
            for (const client of windowClients) {
                if (client.url === url && 'focus' in client) {
                    return client.focus();
                }
            }
            // Otherwise, open a new window/tab
            if (clients.openWindow) {
                return clients.openWindow(url);
            }
        })
    );
});
```

---

??? info "Deep dive: what pywebpush sends"
    The **Web Push protocol** (RFC 8030) defines the request your server sends to the `endpoint`:

    - The body is **encrypted** with the subscription's `p256dh` and `auth` keys (RFC 8291), so the push service passes it on without being able to read it.
    - **VAPID** (RFC 8292) identifies your server: the request carries a token signed with your private key, which the push service checks against the public key the browser subscribed with.
    - `TTL` says how many seconds the push service should keep the message if the device is offline.
    - `Urgency` (`very-low`, `low`, `normal`, `high`) lets the device save battery by delaying unimportant messages.

    ```
    POST https://fcm.googleapis.com/fcm/send/dYp8Xz... HTTP/1.1
    TTL: 3600
    Urgency: normal
    Content-Type: application/octet-stream
    Content-Encoding: aes128gcm
    Authorization: vapid t=<signed token>, k=<public key>

    [encrypted payload bytes]
    ```

---

## Push in native apps: FCM and APNs

Native mobile apps use the platform's own push service:

- **Firebase Cloud Messaging (FCM)**, from Google, delivers to Android apps (and to iOS and web apps through its SDK). Chrome's Web Push endpoints are on `fcm.googleapis.com` too. FCM can send *notification* messages, which the system displays, and *data* messages, which your app handles silently.
- **Apple Push Notification service (APNs)** is the only way to reach iOS and macOS apps, and it also carries Safari's Web Push. Your server needs an Apple Developer account and a signing key, and payloads are limited to 4 KB:

```json
{
  "aps": {
    "alert": { "title": "Export ready", "body": "students.csv can be downloaded" },
    "badge": 1,
    "sound": "default"
  },
  "export_id": 42
}
```

The flow matches Web Push, with a **device token** in place of the subscription:

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant OS as Phone OS
    participant P as FCM or APNs
    participant S as Your server
    App->>OS: ask for notification permission
    OS->>P: register this app on this device
    P-->>App: device token
    App->>S: POST /devices {token}
    Note over S: later, an event happens
    S->>P: send to the token
    P->>OS: deliver
    OS->>App: show it, or wake the app
```

## Web push and native push compared

The phone's operating system keeps one connection to FCM or APNs open at all times, even when every app is closed, and wakes the right app when a message arrives. Browsers do the same for web push, with one difference on desktop: the **browser** must be running (in the background is enough). On Android, Chrome's push messages arrive through the system's FCM connection, so they work even when Chrome isn't open.

| | Web push | Native push |
|---|---|---|
| Built from | Service worker + Push API + Web Push protocol | The platform's SDK |
| Works with the page or app closed | Yes | Yes |
| Works with the browser closed | Desktop: no. Android: yes | Not applicable: the OS handles it |
| Platforms | Any modern browser; on iPhone, only for web apps added to the Home Screen (iOS 16.4+) | One codebase per platform, or a cross-platform SDK |
| Permission | The browser asks | The operating system asks |
| Payload privacy | Encrypted end to end; the push service can't read it | Readable by FCM or APNs |

---

## The whole Web Push flow

```mermaid
sequenceDiagram
    participant B as Browser + service worker
    participant P as Push service (FCM / Mozilla)
    participant S as Your server
    Note over B,S: Setup, once
    B->>B: load the page, register /sw.js
    B->>P: pushManager.subscribe()
    P-->>B: endpoint URL + keys
    B->>S: POST the subscription (saved in the DB)
    Note over B,S: Sending, for each event
    S->>S: an event happens (order shipped...)
    S->>P: encrypted payload to each saved endpoint
    P->>B: deliver to the device
    B->>B: 'push' event → showNotification()
    B->>B: user clicks → notificationclick opens the page
```

---

## Using push well

Push brings users back and makes an app feel responsive, but careless notifications are one of the quickest ways to get blocked or uninstalled.

- **Ask at a meaningful moment.** Explain the benefit first ("Get notified when your export is ready"), then show the browser's prompt when the user clicks. If they refuse, only they can undo it, in the browser's site settings, so don't waste the prompt on page load; Chrome and Firefox also quieten sites that ask too early.
- **Send only what the user wants**, let them choose which kinds, and respect quiet hours. Use `Urgency` and `TTL` so a reminder isn't delivered hours late.
- **Clean up.** A `404` or `410` from the push service means the subscription is gone: delete it.

!!! mistake "Common mistake: sending pushes inside the request"
    Looping over every subscription and calling the push service inside a Flask view makes the request as slow as the slowest push service, and fails if one is down. Queue a Celery task per notification instead, as with email.

## Summary

!!! takeaways "Remember"
    - When the tab is closed, no connection is open, so a **push service** run by the browser vendor delivers the message.
    - Flow: ask permission → `pushManager.subscribe()` → send the subscription to your server → server sends with VAPID keys → the service worker shows the notification.
    - Push payloads are encrypted, and only the user's browser can read them.
    - Ask for permission at a meaningful moment, not on page load.

??? abstract "Recap card: every way to update the client"
    | Technique | How it works | Best for |
    |---|---|---|
    | Polling | The client asks on a timer | Rare updates, job status, prototypes |
    | Long polling | The server holds the request until there's news | Near-real-time over plain HTTP |
    | SSE | One HTTP response the server keeps writing to | One-way live feeds and progress |
    | WebSockets | One open two-way connection | Chat, games, shared editing |
    | Web Push | Service worker + push service | Browser notifications with the tab closed |
    | FCM / APNs | The phone's own push connection | Native mobile apps |

That completes Week 10: from message queues inside your system, through webhooks between companies, to every way of reaching the browser.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Which component actually displays a web push notification when the site isn't open?

    ??? success "Show answer"
        The site's **service worker**. The browser wakes it to handle the `push` event, and it calls `self.registration.showNotification(...)`.

!!! quiz "Question 2"
    Put these in order: server sends push · user grants permission · browser subscribes · server stores the subscription.

    ??? success "Show answer"
        User grants permission → browser subscribes → server stores the subscription → server sends the push.

!!! quiz "Question 3"
    Your server gets `410 Gone` when sending a push to one of a user's subscriptions. What happened, and what should the code do?

    ??? success "Show answer"
        That subscription no longer exists: the user unsubscribed, cleared site data, or the browser replaced it. Delete it from your database and keep sending to the user's other subscriptions.
