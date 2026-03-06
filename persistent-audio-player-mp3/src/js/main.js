// js/main.js

document.addEventListener("DOMContentLoaded", () => {
  const player = document.getElementById("persistent-player");
  const trackTitleEl = document.getElementById("track-title");
  const playPauseBtn = document.getElementById("play-pause-btn");
  const currentTimeEl = document.getElementById("current-time");
  const trackList = document.getElementById("track-list");

  if (!window.SharedWorker) {
    player.innerHTML =
      "<p>Your browser does not support Shared Workers. Persistence will not work.</p>";
    return;
  }

  const worker = new SharedWorker("js/audio-worker.js");
  const broadcastChannel = new BroadcastChannel("audio_player_channel");

  // --- Communication with Worker ---

  function sendCommand(command, url = null) {
    worker.port.postMessage({ command, url });
  }

  // --- Event Listeners ---

  if (trackList) {
    trackList.addEventListener("click", (e) => {
      if (e.target && e.target.matches("button.play-track-btn")) {
        const url = e.target.getAttribute("data-src");
        sendCommand("LOAD_AND_PLAY", url);
      }
    });
  }

  playPauseBtn.addEventListener("click", () => {
    const isPlaying = playPauseBtn.getAttribute("data-playing") === "true";
    if (isPlaying) {
      sendCommand("PAUSE");
    } else {
      sendCommand("PLAY");
    }
  });

  // --- UI Update Logic ---

  function formatTime(seconds) {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60)
      .toString()
      .padStart(2, "0");
    return `${min}:${sec}`;
  }

  function updateUI(state) {
    if (!state.currentTrackUrl) {
      player.style.display = "none";
      return;
    }

    player.style.display = "flex";
    const trackName = state.currentTrackUrl.split("/").pop();
    trackTitleEl.textContent = trackName;
    currentTimeEl.textContent = formatTime(state.currentTime);

    if (state.isPlaying) {
      playPauseBtn.textContent = "Pause";
      playPauseBtn.setAttribute("data-playing", "true");
    } else {
      playPauseBtn.textContent = "Play";
      playPauseBtn.setAttribute("data-playing", "false");
    }
  }

  // Listen for state updates broadcasted by the worker
  broadcastChannel.onmessage = (event) => {
    if (event.data.type === "STATE_UPDATE") {
      updateUI(event.data.state);
    }
  };

  // When a page loads, it needs to get the current state from the worker
  // to initialize its UI correctly.
  sendCommand("GET_STATE");
});
