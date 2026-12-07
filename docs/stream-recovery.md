# Streaming and recovery

The browser sends the session token in an Authorization Bearer header on both JSON and streaming
requests. A fetch-based SSE parser handles network chunks independently from event boundaries,
including fragmented data, repeated sequences and multiline data fields.

The backend has durable response states:

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> in_progress
  pending --> cancelled
  in_progress --> completed
  in_progress --> failed
  in_progress --> cancelled
```

This summarizes the normal lifecycle; exact validation of terminal transitions belongs to the
response service. A client must not infer success from a closed stream or repeat execution solely
because it lost the connection.

There is no replay guarantee for streamed deltas. After reload or interruption, read durable state
and reconcile with bootstrap. Do not fabricate missing partial text. Terminal observations are
monotonic: an older pending result cannot overwrite completion or cancellation already confirmed.
A conflict indicating another active response triggers state recovery rather than another execution.
