// Heartbeat worker for the devtools guard in app-runtime.js.
//
// Open devtools pauses this worker on `debugger`, so the heartbeat stops,
// while the page itself keeps running and can blank the tab.
setInterval(function heartbeat() {
  // eslint-disable-next-line no-debugger
  debugger;
  postMessage(0);
}, 200);
