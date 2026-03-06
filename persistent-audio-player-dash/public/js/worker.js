// A Set is more efficient for add/delete than an array.
const ports = new Set();

// The single source of truth for the application state.
let appState = {
  currentSrc: null,
  stationName: "Nothing Playing",
  isPlaying: false,
  volume: 1.0,
  // We don't track currentTime here, as live streams don't have a shared time.
};

/**
 * Broadcasts the current application state to all connected tabs.
 */
function broadcastState() {
  const stateMessage = {
    type: "STATE_UPDATE",
    state: appState,
  };
  for (const port of ports) {
    port.postMessage(stateMessage);
  }
}

// Fired when a new client (tab, window) connects to the worker.
self.onconnect = (e) => {
  const port = e.ports[0];
  ports.add(port);

  // When a port receives a message, process it.
  port.onmessage = (event) => {
    const { type, payload } = event.data;

    switch (type) {
      case "PLAY":
        if (appState.currentSrc !== payload.src) {
          appState.currentSrc = payload.src;
          appState.stationName = payload.name;
        }
        appState.isPlaying = true;
        break;

      case "PAUSE":
        appState.isPlaying = false;
        break;

      case "SET_VOLUME":
        appState.volume = payload.volume;
        break;

      // This case handles a tab closing gracefully.
      case "CLIENT_DISCONNECT":
        ports.delete(port);
        return; // Don't broadcast on disconnect
    }

    // After any state change, broadcast the new state to all clients.
    broadcastState();
  };

  // When the script connection is closed (e.g., tab closed), remove its port.
  // This is a simple cleanup mechanism.
  port.onclose = () => {
    ports.delete(port);
  };

  // Immediately send the current state to the newly connected client.
  port.postMessage({
    type: "STATE_INIT",
    state: appState,
  });
};
