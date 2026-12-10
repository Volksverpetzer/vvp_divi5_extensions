import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react";
import { Button } from "@volksverpetzer/ui-web";
import { trackEvent } from "../../utils/plausible";
import { displayUrl, qrSvg } from "./share-url";
import { DEFAULT_BUTTON_TEXT, QR_LABEL } from "./constants";

export type ShareLinkAppProps = {
  /** Empty: no heading. */
  title: string;
  text: string;
  /** Already validated by the caller (safeShareUrl). */
  url: string;
  /** Copy button label; empty means "Link kopieren". */
  buttonText?: string;
  /** false: hide the link text; it is still shared and copied. */
  showUrl?: boolean;
  showQr?: boolean;
  /** false: no background box (no surface colour, padding or radius). */
  showBackground?: boolean;
  /** Plausible events; callers pass false in the Visual Builder/Storybook. */
  track?: boolean;
};

const STATUS_RESET_MS = 2000;
const COPIED_MESSAGE = "Link kopiert!";

const noopSubscribe = () => () => {};

/**
 * Splits the copy button label for the copied crossfade. A label ending in
 * "kopieren" keeps everything before it in place and only swaps that word
 * ("Link kopieren" -> "Link kopiert!", "kopieren" -> "kopiert!"); any
 * other label is swapped as a whole for "Kopiert!".
 */
export const copyLabelParts = (
  label: string,
): { prefix: string; idle: string; done: string } => {
  // The prefix is optional, so a bare "kopieren" swaps too.
  const match = /^(.*\s)?kopieren$/i.exec(label);
  if (!match) return { prefix: "", idle: label, done: "Kopiert!" };
  const prefix = match[1] ?? "";
  return { prefix, idle: label.slice(prefix.length), done: "kopiert!" };
};

export const ShareLinkApp = ({
  title,
  text,
  url,
  buttonText = "",
  showUrl = true,
  showQr = true,
  showBackground = true,
  track = true,
}: ShareLinkAppProps): ReactElement => {
  const copyLabel = buttonText.trim() || DEFAULT_BUTTON_TEXT;
  const { prefix, idle, done } = copyLabelParts(copyLabel);
  const heading = title.trim();
  // false on the server and during hydration, then the real value.
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const [status, setStatus] = useState("");
  // The button itself shows the success; the status line only shows errors.
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const svg = useMemo(() => (showQr ? qrSvg(url) : ""), [showQr, url]);

  const showStatus = (message: string, success = false) => {
    setStatus(message);
    setCopied(success);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      setStatus("");
      setCopied(false);
    }, STATUS_RESET_MS);
  };

  const handleShare = async () => {
    try {
      await navigator.share({ title, text, url });
    } catch {
      return; // cancelled or failed: stay silent
    }
    if (track) trackEvent("Link Shared", { method: "native-share", url });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      showStatus("Konnte Link nicht kopieren.");
      return;
    }
    showStatus(COPIED_MESSAGE, true);
    if (track) trackEvent("Link Copied", { location: "share", url });
  };

  return (
    <div
      className={`vvp-share-link${showBackground ? "" : " vvp-share-link--plain"}`}
    >
      {svg && (
        <div className="vvp-share-link__qr">
          <div
            className="vvp-share-link__qr-code"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <span className="vvp-share-link__qr-label">{QR_LABEL}</span>
        </div>
      )}
      <div className="vvp-share-link__body">
        {heading && <h3 className="vvp-share-link__title">{heading}</h3>}
        {text && <p className="vvp-share-link__text">{text}</p>}
        {showUrl && (
          <a className="vvp-share-link__url" href={url} title={url}>
            {displayUrl(url)}
          </a>
        )}
        <div className="vvp-share-link__actions">
          {canShare && (
            <Button
              type="button"
              variant="tonal"
              className="vvp-share-link__btn vvp-share-link__btn--share"
              onClick={handleShare}
            >
              Teilen
            </Button>
          )}
          <Button
            type="button"
            variant="tonal"
            className={`vvp-share-link__btn vvp-share-link__btn--copy${
              copied ? " is-copied" : ""
            }`}
            aria-label={copyLabel}
            onClick={handleCopy}
          >
            {/* The prefix ("Link ") stays put; only the rest crossfades. */}
            <span className="vvp-share-link__copy-label" aria-hidden="true">
              {prefix}
              <span className="vvp-share-link__copy-swap">
                <span className="vvp-share-link__copy-idle">{idle}</span>
                <span className="vvp-share-link__copy-done">{done}</span>
              </span>
            </span>
          </Button>
        </div>
        <p
          className={`vvp-share-link__status${
            copied ? " vvp-share-link__status--sr" : ""
          }`}
          aria-live="polite"
        >
          {status}
        </p>
      </div>
    </div>
  );
};
