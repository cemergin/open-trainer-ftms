---
"@open-trainer/ftms": patch
---

Cancel pending starts and targets when a trainer pauses, stops, or resets. Keep late acknowledgements from restoring stale activity, cancel queued motion on command timeouts, and retire lost connections before reconnecting.

Pass an optional AbortSignal to transport writes. Web Bluetooth checks it just before hardware dispatch so an interrupted, superseded, timed-out, or closed command cannot leave the GATT queue later.
