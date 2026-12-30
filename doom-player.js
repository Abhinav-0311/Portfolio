(function () {
  const DOOM_IFRAME_SRC = "./play/doom/index.html";

  const launchBtn = document.getElementById("doom-launch-btn");
  const modal = document.getElementById("doom-modal");
  const frame = document.getElementById("doom-modal-frame");
  const viewport = document.getElementById("doom-viewport");
  const loadingEl = document.getElementById("doom-loading");
  const fullscreenBtn = document.getElementById("doom-fullscreen-btn");
  const exitBtn = document.getElementById("doom-exit-btn");

  if (!launchBtn || !modal || !frame || !viewport || !exitBtn) return;

  let isOpen = false;
  let iframe = null;
  let lastFocused = null;

  function updateFullscreenLabel() {
    if (!fullscreenBtn) return;
    const isFs = document.fullscreenElement === frame || document.fullscreenElement === viewport;
    fullscreenBtn.textContent = isFs ? "Exit Fullscreen" : "Fullscreen";
  }

  function onWindowKeydown(event) {
    if (!isOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeModal();
    }
  }

  function onMessage(event) {
    if (event.origin !== window.location.origin) return;
    if (event.data && event.data.type === "doom-ready") {
      if (loadingEl) loadingEl.hidden = true;
      if (iframe) iframe.focus();
    }
  }

  function openModal() {
    if (isOpen) return;
    isOpen = true;
    lastFocused = document.activeElement || launchBtn;
    document.body.dataset.doomOpen = "true";
    document.body.classList.add("doom-modal-open");
    modal.hidden = false;
    launchBtn.setAttribute("aria-expanded", "true");

    if (loadingEl) loadingEl.hidden = false;

    // Lazy-create iframe ONLY on user click so homepage makes zero DOOM requests on load.
    iframe = document.createElement("iframe");
    iframe.className = "doom-iframe";
    iframe.src = DOOM_IFRAME_SRC;
    iframe.title = "DOOM (1993) WebAssembly Player";
    iframe.setAttribute("allow", "autoplay; fullscreen; gamepad");
    iframe.setAttribute("allowfullscreen", "true");
    iframe.addEventListener("load", () => {
      if (loadingEl) loadingEl.hidden = true;
      try {
        iframe.focus();
        iframe.contentWindow && iframe.contentWindow.focus();
      } catch (_) {}
    });
    viewport.appendChild(iframe);

    exitBtn.focus();
    document.addEventListener("keydown", onWindowKeydown, true);
    window.addEventListener("message", onMessage);
  }

  function closeModal() {
    if (!isOpen) return;
    isOpen = false;

    if (document.fullscreenElement) {
      try {
        document.exitFullscreen().catch(() => {});
      } catch (_) {}
    }

    document.removeEventListener("keydown", onWindowKeydown, true);
    window.removeEventListener("message", onMessage);
    delete document.body.dataset.doomOpen;
    document.body.classList.remove("doom-modal-open");

    // Removing the iframe cleanly terminates WASM, audio context, pointer lock & event listeners.
    if (iframe) {
      iframe.src = "about:blank";
      iframe.remove();
      iframe = null;
    }

    modal.hidden = true;
    launchBtn.setAttribute("aria-expanded", "false");
    const target = lastFocused && typeof lastFocused.focus === "function" ? lastFocused : launchBtn;
    target.focus();
  }

  function toggleFullscreen() {
    if (!frame) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (typeof frame.requestFullscreen === "function") {
      frame.requestFullscreen().catch(() => {});
    }
  }

  launchBtn.addEventListener("click", openModal);
  exitBtn.addEventListener("click", closeModal);
  if (fullscreenBtn) fullscreenBtn.addEventListener("click", toggleFullscreen);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener("fullscreenchange", updateFullscreenLabel);

  window.__DOOM_PLAYER_META__ = Object.freeze({
    port: "raz0red/webprboom (PrBoom WebAssembly)",
    commit: "09a94c8ee18adf4b1719b76e22a4a6fd98b6539d",
    buildCommit: "552fbafabb501e223c6b3879a47161ba43b83053",
    src: DOOM_IFRAME_SRC,
  });
})();
