import * as React from "react";
import { createRoot } from "react-dom/client";
import { ShareLinkApp } from "./App";
import { safeShareUrl } from "./share-url";
import { isOn } from "./constants";

const initAll = () => {
  const mounts = document.querySelectorAll<HTMLElement>(
    '.vvp-share-link__mount:not([data-share-link-initialized="true"])',
  );
  mounts.forEach((mount) => {
    mount.setAttribute("data-share-link-initialized", "true");

    const title = mount.getAttribute("data-title") || "";
    const text = mount.getAttribute("data-text") || "";
    const buttonText = mount.getAttribute("data-button-text") || "";
    const showUrl = isOn(mount.getAttribute("data-show-url"));
    const showQr = isOn(mount.getAttribute("data-show-qr"));
    const showBackground = isOn(mount.getAttribute("data-show-background"));
    const url = safeShareUrl(
      mount.getAttribute("data-url") || "",
      window.location.origin + window.location.pathname,
    );

    createRoot(mount).render(
      <ShareLinkApp
        title={title}
        text={text}
        url={url}
        buttonText={buttonText}
        showUrl={showUrl}
        showQr={showQr}
        showBackground={showBackground}
      />,
    );
  });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll);
} else {
  initAll();
}

document.addEventListener("et_pb_reinit_modules", initAll);
document.addEventListener("ajaxComplete", initAll);

if (document.body && "MutationObserver" in window) {
  const observer = new MutationObserver(initAll);
  observer.observe(document.body, { childList: true, subtree: true });
}
