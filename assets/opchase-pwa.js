(function () {
  var deferredPrompt = null;
  var installBtn = null;
  var popover = null;
  var lastFocus = null;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (e) {}
    return window.navigator.standalone === true;
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isMobileHint() {
    var ua = navigator.userAgent || "";
    return /Android/i.test(ua) || /Mobile/i.test(ua);
  }

  function injectStyle() {
    if (document.getElementById("opchase-pwa-css")) return;
    var css = document.createElement("style");
    css.id = "opchase-pwa-css";
    css.textContent =
      ".op-ftw .op-ft-col button.op-pwa-btn{display:inline-block;margin:0;padding:3px 0;border:0;background:transparent;color:var(--text-2);font:inherit;line-height:1.4;text-align:left;cursor:pointer}" +
      ".op-ftw .op-ft-col button.op-pwa-btn:hover{color:var(--text)}" +
      "@media (max-width:760px){.op-ftw .op-ft-col button.op-pwa-btn{padding:6px 0}}" +
      ".op-pwa-mask{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(11,13,17,.55);box-sizing:border-box}" +
      ".op-pwa-dialog{width:min(420px,100%);max-width:100%;box-sizing:border-box;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:12px;padding:16px 16px 14px;box-shadow:0 12px 40px rgba(0,0,0,.28)}" +
      ".op-pwa-dialog p{margin:0 0 14px;line-height:1.45;color:var(--text)}" +
      ".op-pwa-dialog .op-pwa-close{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font:inherit;cursor:pointer}";
    document.head.appendChild(css);
  }

  function findInfoCol() {
    var footer = document.querySelector("footer.site-f");
    if (!footer) return null;
    var cols = footer.querySelectorAll(".op-ft-col");
    for (var i = 0; i < cols.length; i++) {
      var heading = cols[i].querySelector(".op-ft-h");
      if (heading && String(heading.textContent || "").trim() === "Info & Legal") return cols[i];
    }
    return null;
  }

  function hideButton() {
    if (!installBtn) return;
    var li = installBtn.parentNode;
    if (li && li.parentNode) li.parentNode.removeChild(li);
    installBtn = null;
  }

  function closePopover() {
    if (!popover) return;
    if (popover.parentNode) popover.parentNode.removeChild(popover);
    popover = null;
    document.removeEventListener("keydown", onKey);
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault();
      closePopover();
    }
  }

  function openPopover(text) {
    closePopover();
    lastFocus = installBtn;
    var mask = document.createElement("div");
    mask.className = "op-pwa-mask";
    var dialog = document.createElement("div");
    dialog.className = "op-pwa-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Add to Home Screen");
    var p = document.createElement("p");
    p.textContent = text;
    var close = document.createElement("button");
    close.type = "button";
    close.className = "op-pwa-close";
    close.textContent = "Close";
    dialog.appendChild(p);
    dialog.appendChild(close);
    mask.appendChild(dialog);
    document.body.appendChild(mask);
    popover = mask;
    close.addEventListener("click", closePopover);
    mask.addEventListener("click", function (e) {
      if (e.target === mask) closePopover();
    });
    document.addEventListener("keydown", onKey);
    close.focus();
  }

  function onInstallClick() {
    if (deferredPrompt) {
      var ev = deferredPrompt;
      deferredPrompt = null;
      ev.prompt();
      Promise.resolve(ev.userChoice).then(function (choice) {
        if (choice && choice.outcome === "accepted") hideButton();
      }).catch(function () {});
      return;
    }
    if (isIOS()) {
      openPopover('Tap the Share button in Safari, then choose "Add to Home Screen".');
      return;
    }
    if (isMobileHint()) {
      openPopover("Use your browser menu to bookmark or add OPChase to your home screen.");
      return;
    }
    openPopover("Press ⌘D (Mac) or Ctrl+D (Windows) to bookmark OPChase.");
  }

  function boot() {
    if (isStandalone()) return;
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
    });
    injectStyle();
    var col = findInfoCol();
    if (!col) return;
    var ul = col.querySelector("ul");
    if (!ul) return;
    if (ul.querySelector("button.op-pwa-btn")) return;
    var li = document.createElement("li");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "op-pwa-btn";
    btn.textContent = "Add to Home Screen";
    btn.addEventListener("click", onInstallClick);
    li.appendChild(btn);
    ul.appendChild(li);
    installBtn = btn;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
