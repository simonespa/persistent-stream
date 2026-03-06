// public/js/main.js

document.addEventListener("DOMContentLoaded", () => {
  // --- DOM Element References ---
  const playerContainer = document.getElementById("audio-player-container");
  const stationButtons = document.querySelectorAll(".station-button");
  let playPauseBtn, volumeSlider, nowPlayingSpan, audioEl;

  // --- State & Constants ---
  const AUDIO_LOCK_NAME = "persistent-audio-playback-lock";
  let localState = {}; // Holds the state received from the worker.

  // --- Worker Initialization ---
  // Ensure the browser supports SharedWorker
  if (typeof SharedWorker === "undefined") {
    alert(
      "Your browser does not support SharedWorker. The audio player will not persist across tabs."
    );
    return;
  }

  const worker = new SharedWorker("/js/worker.js", {
    name: "audio-player-worker",
  });
  worker.port.start();

  // --- UI Creation ---
  function createPlayerUI() {
    playerContainer.innerHTML = `
            <div class="player-info">Now Playing: <span id="now-playing">Nothing</span></div>
            <div class="player-controls">
                <button id="play-pause-btn" aria-label="Play/Pause">▶️</button>
                <div class="volume-control">
                    <span>🔈</span>
                    <input type="range" id="volume-slider" min="0" max="1" step="0.01" value="1" aria-label="Volume">
                    <span>🔊</span>
                </div>
            </div>
            <audio id="audio-element"></audio>
        `;
    // Re-assign element references after creating them
    playPauseBtn = document.getElementById("play-pause-btn");
    volumeSlider = document.getElementById("volume-slider");
    nowPlayingSpan = document.getElementById("now-playing");
    audioEl = document.getElementById("audio-element");
    addPlayerEventListeners();
  }

  // --- Core Logic ---

  /**
   * Updates the entire UI based on the state object.
   * @param {object} state - The application state from the SharedWorker.
   */
  function updateUI(state) {
    localState = state; // Cache the latest state locally

    // Update "Now Playing" text
    nowPlayingSpan.textContent = state.stationName || "Nothing";

    // Update Play/Pause button
    playPauseBtn.textContent = state.isPlaying ? "⏸️" : "▶️";

    // Update Volume slider
    volumeSlider.value = state.volume;

    // Update station buttons to show which is active
    stationButtons.forEach((button) => {
      if (state.isPlaying && button.dataset.src === state.currentSrc) {
        button.classList.add("playing");
      } else {
        button.classList.remove("playing");
      }
    });
  }

  /**
   * Manages the actual audio playback using navigator.locks to ensure only one tab plays.
   * @param {object} state - The application state from the SharedWorker.
   */
  async function handlePlayback(state) {
    if (!state.currentSrc) {
      audioEl.pause();
      return;
    }

    if (state.isPlaying) {
      // Request the lock. The 'ifAvailable: true' option means we don't wait.
      // If another tab has the lock, this will be null.
      await navigator.locks.request(
        AUDIO_LOCK_NAME,
        { ifAvailable: true },
        async (lock) => {
          if (lock) {
            // This tab has acquired the lock and is now the "leader".
            console.log("Audio lock acquired. This tab is now playing.");
            if (audioEl.src !== state.currentSrc) {
              audioEl.src = state.currentSrc;
            }
            audioEl.volume = state.volume;
            try {
              await audioEl.play();
            } catch (error) {
              console.error("Playback failed:", error);
              // If playback fails, tell the worker to pause.
              worker.port.postMessage({ type: "PAUSE" });
            }
            // The lock is held until this async function completes.
            // We return a promise that never resolves to hold the lock indefinitely.
            // The browser will automatically release the lock if the tab is closed.
            await new Promise(() => {});
          } else {
            // Lock is held by another tab. Ensure this tab's audio is paused.
            console.log(
              "Audio lock is held by another tab. UI is synced, but this tab is silent."
            );
            audioEl.pause();
          }
        }
      );
    } else {
      // If state is not playing, all tabs should pause their audio.
      audioEl.pause();
    }
  }

  // --- Event Listeners ---
  function addPlayerEventListeners() {
    playPauseBtn.addEventListener("click", () => {
      if (localState.isPlaying) {
        worker.port.postMessage({ type: "PAUSE" });
      } else {
        // If paused, we need a source to play.
        if (localState.currentSrc) {
          worker.port.postMessage({
            type: "PLAY",
            payload: {
              src: localState.currentSrc,
              name: localState.stationName,
            },
          });
        }
      }
    });

    volumeSlider.addEventListener("input", (e) => {
      const newVolume = parseFloat(e.target.value);
      audioEl.volume = newVolume; // Update local audio immediately for responsiveness
      worker.port.postMessage({
        type: "SET_VOLUME",
        payload: { volume: newVolume },
      });
    });

    stationButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const src = button.dataset.src;
        const name = button.dataset.name;
        worker.port.postMessage({ type: "PLAY", payload: { src, name } });
      });
    });
  }

  // Listen for messages from the SharedWorker
  worker.port.onmessage = (event) => {
    const { type, state } = event.data;
    if (type === "STATE_INIT" || type === "STATE_UPDATE") {
      updateUI(state);
      handlePlayback(state);
    }
  };

  // Notify worker when tab is closing
  window.addEventListener("beforeunload", () => {
    worker.port.postMessage({ type: "CLIENT_DISCONNECT" });
  });

  // --- Page Initialization ---
  function initializePage() {
    createPlayerUI();

    // Set active navigation link
    const currentPath = window.location.pathname;
    document.querySelectorAll(".nav-link").forEach((link) => {
      if (link.getAttribute("href") === currentPath) {
        link.classList.add("active");
      }
    });
  }

  initializePage();
});
