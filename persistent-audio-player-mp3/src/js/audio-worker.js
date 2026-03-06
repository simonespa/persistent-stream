let audioContext;
let audioBuffer;
let sourceNode;
let currentTrackUrl = null;
let isPlaying = false;
let startTime = 0; // When playback started in the AudioContext's timeline
let pauseTime = 0; // Time within the track where it was paused
const connectedPorts = new Set();

// BroadcastChannel for all tabs to listen to state changes from the worker.
const broadcastChannel = new BroadcastChannel("audio_player_channel");

/**
 * Broadcasts the current player state to all connected pages.
 */
function broadcastState() {
  const message = {
    type: "STATE_UPDATE",
    state: {
      currentTrackUrl,
      isPlaying,
      currentTime: getCurrentTime(),
    },
  };
  broadcastChannel.postMessage(message);
}

/**
 * Calculates the current playback time.
 */
function getCurrentTime() {
  if (!isPlaying) {
    return pauseTime;
  }
  if (audioContext) {
    // audioContext.currentTime is a monotonically increasing value.
    // We subtract the time when we started playing to get the track's current position.
    return pauseTime + (audioContext.currentTime - startTime);
  }
  return 0;
}

/**
 * Loads and decodes audio from a URL.
 * In a real-world live streaming app, this is where you would handle
 * chunks of data coming from a WebSocket.
 */
async function loadAudio(url) {
  // In a WebSocket-based streaming app, you wouldn't fetch the whole file.
  // You'd receive ArrayBuffers via ws.onmessage, and manage them in a buffer queue.
  const response = await fetch(url);
  const arrayBuffer = await response.arrayBuffer();

  // The Web Audio API requires an AudioContext to decode data.
  // We create a new one for each track to ensure a clean state.
  if (audioContext) {
    audioContext.close();
  }
  audioContext = new AudioContext();
  audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
}

/**
 * Plays the loaded audio buffer from a specific offset.
 */
function play(offset = 0) {
  if (!audioBuffer) return;

  // Stop any previously playing source
  if (sourceNode) {
    sourceNode.disconnect();
  }

  sourceNode = audioContext.createBufferSource();
  sourceNode.buffer = audioBuffer;
  sourceNode.connect(audioContext.destination);

  // Start playback. The first argument is 'when' (0 for immediately),
  // the second is the 'offset' within the buffer.
  sourceNode.start(0, offset);

  isPlaying = true;
  startTime = audioContext.currentTime; // Record the context time when playback starts
  pauseTime = offset; // The starting offset is our initial pauseTime
  broadcastState();
}

/**
 * Pauses the audio playback.
 */
function pause() {
  if (!sourceNode || !isPlaying) return;

  sourceNode.stop(); // Stops playback immediately
  // Record the position where we paused
  pauseTime += audioContext.currentTime - startTime;
  isPlaying = false;
  broadcastState();
}

// --- Worker Connection Handling ---

self.onconnect = (e) => {
  const port = e.ports[0];
  connectedPorts.add(port);

  port.onmessage = async (event) => {
    const { command, url } = event.data;

    switch (command) {
      case "LOAD_AND_PLAY":
        if (currentTrackUrl === url && sourceNode) {
          if (!isPlaying) {
            play(pauseTime); // Resume
          }
        } else {
          currentTrackUrl = url;
          pauseTime = 0;
          await loadAudio(url);
          play();
        }
        break;

      case "PLAY":
        if (sourceNode && !isPlaying) {
          play(pauseTime);
        }
        break;

      case "PAUSE":
        pause();
        break;

      case "GET_STATE":
        // Send the current state to the requesting page
        port.postMessage({
          type: "STATE_UPDATE",
          state: {
            currentTrackUrl,
            isPlaying,
            currentTime: getCurrentTime(),
          },
        });
        break;
    }
  };

  port.onclose = () => {
    connectedPorts.delete(port);
  };
};

// Periodically broadcast the current time while playing
setInterval(() => {
  if (isPlaying) {
    broadcastState();
  }
}, 1000);



Radio 1 Xtra: 
