/**
 * offscreen.js
 * Runs inside the hidden offscreen document. This is the only context in
 * an MV3 extension that can keep an <audio> element alive independent of
 * the popup, so all real playback happens here, remote-controlled by
 * messages from background.js.
 */

const audio = document.getElementById("player");

audio.addEventListener("ended", () => {
  chrome.runtime.sendMessage({ target: "background", type: "TRACK_ENDED" });
});

audio.addEventListener("error", () => {
  chrome.runtime.sendMessage({ target: "background", type: "TRACK_ERROR" });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "offscreen") return;

  switch (message.type) {
    case "PLAY":
      if (typeof message.volume === "number") audio.volume = message.volume;
      if (audio.src !== message.url) audio.src = message.url;
      audio.currentTime = 0;
      audio.play().catch(() => {
        chrome.runtime.sendMessage({ target: "background", type: "TRACK_ERROR" });
      });
      break;

    case "PAUSE":
      audio.pause();
      break;

    case "RESUME":
      audio.play().catch(() => {
        chrome.runtime.sendMessage({ target: "background", type: "TRACK_ERROR" });
      });
      break;

    case "SET_VOLUME":
      audio.volume = message.volume;
      break;

    case "STOP":
      audio.pause();
      audio.currentTime = 0;
      break;
  }

  sendResponse({ ok: true });
  return true;
});
