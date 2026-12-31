---
"@open-trainer/ftms": patch
---

Reject pending Web Bluetooth operations on disconnect so a stalled GATT call cannot block reconnection. Ignore late notifications and avoid dispatching queued writes on a replacement connection.
