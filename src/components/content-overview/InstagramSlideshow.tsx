import React, { useState, useEffect } from "react";
import { Badge, MetaText } from "@volksverpetzer/ui-web";
import classnames from "classnames";
import { CopyLinkButton } from "../shared/CopyLinkButton";
import { trackPageview } from "../../utils/plausible";
// The card reuses the article cards' markup classes (feed card, footer).
import "../shared/ArticleCard.css";

interface Slide {
  thumb: string;
  video: string;
}

interface InstagramSlideshowProps {
  permalink: string;
  postId?: string;
  caption: string;
  date: string;
  badgeLabel: string;
  slides: Slide[];
  isCarousel: boolean;
}

const trackInstaView = (postId: string) => {
  if (!postId) return;
  trackPageview(window.location.origin + "/insta/" + postId);
};

const parseCaption = (text: string): React.ReactNode[] => {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: "var(--vvp-primary-muted, #307ea4)",
          wordBreak: "break-all",
        }}
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
};

const InstaIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
  </svg>
);

/**
 * How long a slide image may take before the slide shows the "Bild nicht
 * verfügbar" fallback instead of its loading placeholder.
 */
export const IMAGE_LOAD_TIMEOUT_MS = 8000;

const LoadingPlaceholder = () => (
  <div
    className="vvp-co__ig-loading-placeholder"
    style={{
      width: "100%",
      height: "100%",
      background:
        "linear-gradient(90deg, var(--vvp-surface, #e2f0f5) 25%, var(--vvp-surface-disabled, #ddd) 37%, var(--vvp-surface, #e2f0f5) 63%)",
      backgroundSize: "600px 100%",
      borderRadius: "0.25rem",
    }}
  />
);

const ArrowLeftIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ArrowRightIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const BrokenImageFallback = ({ permalink }: { permalink: string }) => (
  <a
    href={permalink}
    target="_blank"
    rel="noopener noreferrer"
    style={{
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      background: "var(--vvp-surface, #f0f0f0)",
      color: "var(--vvp-text-muted, #666)",
      textDecoration: "none",
      fontSize: 13,
      textAlign: "center",
      padding: "0 1rem",
    }}
  >
    <InstaIcon />
    <span>Bild nicht verfügbar — auf Instagram ansehen ↗</span>
  </a>
);

type SlideImages = ReturnType<typeof useSlideImages>;

/**
 * Load state of a card's slide images, shared by the card's slider and its
 * fullscreen view so each image is requested once per card.
 *
 * The media proxy can hang without ever answering or erroring, which would
 * leave a slide on its loading placeholder forever — so a request that
 * hasn't settled after IMAGE_LOAD_TIMEOUT_MS shows the "Bild nicht
 * verfügbar" fallback instead. If the image still arrives later, it
 * replaces the fallback (the render prefers loaded over failed).
 *
 * Keyed by image URL, not slide index, so a changed or reordered `slides`
 * list never inherits another image's state.
 */
const useSlideImages = (slides: Slide[]) => {
  const [loadedUrls, setLoadedUrls] = useState<Set<string>>(new Set());
  const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());
  const requested = React.useRef<Set<string>>(new Set());
  // Requests that haven't settled yet, with their timeout.
  const pending = React.useRef<
    Map<string, { img: HTMLImageElement; timer: ReturnType<typeof setTimeout> }>
  >(new Map());

  useEffect(() => {
    const requestedNow = requested.current;
    const pendingNow = pending.current;
    return () => {
      // Abort unsettled requests (an empty src cancels the fetch) and let
      // them be requested again if the card mounts again (StrictMode).
      pendingNow.forEach(({ img, timer }, url) => {
        clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        img.src = "";
        requestedNow.delete(url);
      });
      pendingNow.clear();
    };
  }, []);

  const markUrlLoaded = React.useCallback((url: string) => {
    setLoadedUrls((prev) => (prev.has(url) ? prev : new Set(prev).add(url)));
  }, []);
  const markUrlFailed = React.useCallback((url: string) => {
    setFailedUrls((prev) => (prev.has(url) ? prev : new Set(prev).add(url)));
  }, []);

  const preload = React.useCallback(
    (index: number) => {
      const url = slides[index]?.thumb;
      if (!url || requested.current.has(url)) return;
      requested.current.add(url);

      const settle = () => {
        const entry = pending.current.get(url);
        if (entry) clearTimeout(entry.timer);
        pending.current.delete(url);
      };

      const img = new Image();
      img.onload = () => {
        settle();
        markUrlLoaded(url);
      };
      img.onerror = () => {
        settle();
        markUrlFailed(url);
      };
      pending.current.set(url, {
        img,
        timer: setTimeout(() => {
          // Keep the request (and its handlers) running: a late image still
          // replaces the fallback.
          markUrlFailed(url);
        }, IMAGE_LOAD_TIMEOUT_MS),
      });
      img.src = url;
    },
    [slides, markUrlLoaded, markUrlFailed],
  );

  const urlAt = (index: number) => slides[index]?.thumb ?? "";
  return {
    preload,
    isLoaded: (index: number) => loadedUrls.has(urlAt(index)),
    isFailed: (index: number) => failedUrls.has(urlAt(index)),
    markLoaded: (index: number) => {
      if (urlAt(index)) markUrlLoaded(urlAt(index));
    },
  };
};

const InternalSlider = ({
  images,
  slides,
  activeIndex,
  setActiveIndex,
  isCarousel,
  caption,
  playingVideos,
  setPlayingVideos,
  onCenterClick,
  onVideoPlay,
  permalink,
  fullscreen = false,
}) => {
  const [showArrows, setShowArrows] = useState(false);
  const { isLoaded, isFailed, markLoaded, preload } = images as SlideImages;
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const arrowTimeout = React.useRef<NodeJS.Timeout | null>(null);
  // The always-present nav zones below cover the full slide area and sit
  // above the fallback link, so clicks never reach it — disable the center
  // zone while the active slide is failed so clicks fall through to the
  // fallback link instead of being swallowed here.
  const activeFailed = isFailed(activeIndex);

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(
        !!(
          document.fullscreenElement ||
          (document as any).webkitFullscreenElement
        ),
      );
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const touchStartX = React.useRef<number>(0);
  const touchEndX = React.useRef<number>(0);

  useEffect(() => {
    // The current slide and its neighbours.
    preload(activeIndex);
    if (activeIndex > 0) preload(activeIndex - 1);
    if (activeIndex < slides.length - 1) preload(activeIndex + 1);
  }, [activeIndex, slides.length, preload]);

  const handleNext = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setPlayingVideos({});
    setActiveIndex((prev: number) => (prev + 1) % slides.length);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setPlayingVideos({});
    setActiveIndex(
      (prev: number) => (prev - 1 + slides.length) % slides.length,
    );
  };

  const handleMouseMove = () => {
    setShowArrows(true);
    if (arrowTimeout.current) clearTimeout(arrowTimeout.current);
    arrowTimeout.current = setTimeout(() => setShowArrows(false), 1500);
  };

  const handleMouseLeave = () => {
    if (arrowTimeout.current) clearTimeout(arrowTimeout.current);
    setShowArrows(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
    touchEndX.current = e.targetTouches[0].clientX;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };
  const handleTouchEnd = () => {
    const distance = touchStartX.current - touchEndX.current;
    if (Math.abs(distance) > 40) {
      distance > 0 ? handleNext() : handlePrev();
    }
  };

  return (
    <div
      className="vvp-co__insta-slider-wrap"
      style={{ position: "relative" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className={classnames("vvp-co-slider vvp-co-slider-fullwidth-off", {
          "vvp-co-slider-no-arrows": !isCarousel,
          "vvp-co-slider-no-pagination": !isCarousel,
        })}
        style={{ paddingBottom: 0 }}
      >
        <div
          className="vvp-co-slides"
          style={{ position: "relative", overflow: "visible", width: "100%" }}
        >
          {slides.map((slide: Slide, index: number) => {
            const isVideo = !!slide.video;
            const isActive = index === activeIndex;
            const isPlaying = !!playingVideos[index];
            return (
              <div
                className={classnames("vvp-co-slide vvp-co-slide-with-image", {
                  "vvp-co-active-slide": isActive,
                })}
                key={index}
                style={{ display: isActive ? "block" : "none" }}
              >
                {isVideo ? (
                  <div
                    className="vvp-co-slide-image"
                    style={
                      fullscreen
                        ? {
                            position: "relative",
                            height: "70vh",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }
                        : {
                            position: "relative",
                            width: "100%",
                            aspectRatio: "3 / 4",
                            overflow: "hidden",
                          }
                    }
                  >
                    {!isPlaying ? (
                      <div
                        style={{
                          position: "relative",
                          cursor: "pointer",
                          width: "100%",
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        onClick={(e) => {
                          // The broken-image link inside opens Instagram;
                          // that click isn't a request to play the video.
                          if ((e.target as Element).closest("a")) return;
                          setPlayingVideos({ [index]: true });
                          onVideoPlay?.();
                        }}
                        onMouseEnter={() => {
                          // With a failed thumbnail the slide shows the
                          // broken-image link; starting the video on hover
                          // would replace it before it can be clicked.
                          if (isFailed(index)) return;
                          setPlayingVideos({ [index]: true });
                          onVideoPlay?.();
                        }}
                      >
                        {isLoaded(index) ? (
                          <img
                            src={
                              slide.thumb ||
                              "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
                            }
                            alt={caption}
                            style={
                              fullscreen
                                ? {
                                    height: "100%",
                                    width: "auto",
                                    maxWidth: "100%",
                                    objectFit: "contain",
                                    display: "block",
                                    opacity: 0,
                                    transition: "opacity 0.3s ease",
                                  }
                                : {
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    display: "block",
                                    opacity: 0,
                                    transition: "opacity 0.3s ease",
                                  }
                            }
                            loading={index === 0 ? "eager" : "lazy"}
                            onLoad={(e) => {
                              markLoaded(index);
                              e.currentTarget.style.opacity = "1";
                            }}
                          />
                        ) : isFailed(index) ? (
                          <BrokenImageFallback permalink={permalink} />
                        ) : (
                          <LoadingPlaceholder />
                        )}
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            background: "rgba(0,0,0,0.6)",
                            borderRadius: "50%",
                            width: 64,
                            height: 64,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <svg
                            width="32"
                            height="32"
                            viewBox="0 0 24 24"
                            fill="white"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    ) : (
                      <video
                        loop
                        playsInline
                        preload="metadata"
                        controls
                        autoPlay
                        muted
                        style={
                          fullscreen || isNativeFullscreen
                            ? {
                                height: "70vh",
                                width: "auto",
                                maxWidth: "100%",
                                objectFit: "contain",
                                display: "block",
                              }
                            : {
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                display: "block",
                              }
                        }
                        onPlay={(e) => {
                          const t = e.currentTarget;
                          document.querySelectorAll("video").forEach((v) => {
                            if (v !== t) v.pause();
                          });
                        }}
                      >
                        <source type="video/mp4" src={slide.video} />
                      </video>
                    )}
                  </div>
                ) : (
                  <div
                    className="vvp-co-slide-image"
                    style={
                      fullscreen
                        ? {
                            height: "70vh",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }
                        : {
                            width: "100%",
                            aspectRatio: "3 / 4",
                            overflow: "hidden",
                          }
                    }
                  >
                    {isLoaded(index) ? (
                      <img
                        src={slide.thumb}
                        alt={caption}
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding="async"
                        style={
                          fullscreen
                            ? {
                                height: "100%",
                                width: "auto",
                                maxWidth: "100%",
                                objectFit: "contain",
                                display: "block",
                                opacity: 0,
                                transition: "opacity 0.3s ease",
                              }
                            : {
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                display: "block",
                                opacity: 0,
                                transition: "opacity 0.3s ease",
                              }
                        }
                        onLoad={(e) => {
                          markLoaded(index);
                          e.currentTarget.style.opacity = "1";
                        }}
                      />
                    ) : isFailed(index) ? (
                      <BrokenImageFallback permalink={permalink} />
                    ) : (
                      <LoadingPlaceholder />
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Always-present navigation zones — invisible but fully clickable */}
          {isCarousel && (
            <>
              {/* Left zone: prev */}
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Vorheriges Bild"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "30%",
                  height: "100%",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  zIndex: 9,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-start",
                  paddingLeft: 10,
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(255,255,255,0.8)",
                    color: "var(--vvp-text, #111)",
                    borderRadius: "50%",
                    width: 36,
                    height: 36,
                    opacity: showArrows ? 1 : 0,
                    transition: "opacity 0.2s",
                    pointerEvents: "none",
                  }}
                >
                  <ArrowLeftIcon />
                </span>
              </button>

              {/* Center zone: open fullscreen overlay. Disabled while the
                  active slide has failed to load, so clicks (and keyboard
                  activation) fall through to BrokenImageFallback's own link
                  underneath instead of being swallowed here — that link is
                  the single place that handles "open Instagram" for a
                  failed slide, in both the card and fullscreen views. */}
              {onCenterClick && (
                <button
                  type="button"
                  disabled={activeFailed}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCenterClick();
                  }}
                  aria-label="Vollbild öffnen"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: "30%",
                    width: "40%",
                    height: "100%",
                    background: "transparent",
                    border: "none",
                    cursor: "zoom-in",
                    zIndex: 9,
                    // disabled alone only stops the click handler and
                    // keyboard focus — it does not exempt the element from
                    // pointer hit-testing, so the click would otherwise
                    // still land here instead of falling through.
                    pointerEvents: activeFailed ? "none" : "auto",
                  }}
                />
              )}

              {/* Right zone: next */}
              <button
                type="button"
                onClick={handleNext}
                aria-label="Nächstes Bild"
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  width: "30%",
                  height: "100%",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  zIndex: 9,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  paddingRight: 10,
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(255,255,255,0.8)",
                    color: "var(--vvp-text, #111)",
                    borderRadius: "50%",
                    width: 36,
                    height: 36,
                    opacity: showArrows ? 1 : 0,
                    transition: "opacity 0.2s",
                    pointerEvents: "none",
                  }}
                >
                  <ArrowRightIcon />
                </span>
              </button>
            </>
          )}
        </div>

        {isCarousel && (
          <div
            className="vvp-co-controllers"
            style={{
              position: "relative",
              marginTop: 10,
              paddingBottom: 0,
              display: "flex",
              justifyContent: "center",
              gap: 6,
              zIndex: 10,
            }}
          >
            {slides.map((_: Slide, index: number) => (
              <span
                key={index}
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background:
                    index === activeIndex
                      ? "var(--vvp-icon-subtle, #8b8b8b)"
                      : "color-mix(in srgb, var(--vvp-icon-subtle, #8b8b8b) 50%, transparent)",
                  display: "inline-block",
                  flexShrink: 0,
                }}
              />
            ))}
          </div>
        )}
        {caption && (
          <p
            className="vvp-co__feed-excerpt vvp-co__feed-excerpt--insta"
            onClick={() => onCenterClick && onCenterClick()}
            style={{
              marginTop: "10px",
              textAlign: "left",
              maxWidth: "100%",
              padding: "0 .875rem",
              pointerEvents: onCenterClick ? "auto" : "none",
              cursor: onCenterClick ? "zoom-in" : "default",
              WebkitLineClamp: isCarousel ? 3 : 4,
            }}
          >
            {caption}
          </p>
        )}
      </div>
    </div>
  );
};

export const InstagramSlideshow: React.FC<InstagramSlideshowProps> = ({
  permalink,
  postId = "",
  caption,
  date,
  badgeLabel,
  slides,
  isCarousel,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingVideos, setPlayingVideos] = useState<Record<number, boolean>>(
    {},
  );
  const [isFullscreen, setFullscreen] = useState(false);
  const images = useSlideImages(slides);
  const trackedSwipe = React.useRef(false);
  const trackedPlay = React.useRef(false);
  const trackedFullscreen = React.useRef(false);

  // Count the fullscreen view once per card, however often it is reopened.
  const openFullscreen = () => {
    setFullscreen(true);
    if (!trackedFullscreen.current) {
      trackedFullscreen.current = true;
      trackInstaView(postId);
    }
  };

  const handleVideoPlay = () => {
    if (!trackedPlay.current) {
      trackedPlay.current = true;
      trackInstaView(postId);
    }
  };

  useEffect(() => {
    if (!trackedSwipe.current && activeIndex >= 1) {
      trackedSwipe.current = true;
      trackInstaView(postId);
    }
  }, [activeIndex, postId]);

  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isFullscreen]);

  return (
    <>
      <div className="vvp-co__feed-card vvp-co__feed-card--insta">
        <InternalSlider
          images={images}
          slides={slides}
          activeIndex={activeIndex}
          setActiveIndex={setActiveIndex}
          isCarousel={isCarousel}
          caption={caption}
          playingVideos={playingVideos}
          setPlayingVideos={setPlayingVideos}
          onCenterClick={openFullscreen}
          onVideoPlay={handleVideoPlay}
          permalink={permalink}
        />

        <div
          className="vvp-co__feed-body vvp-co__feed-body--link"
          onClick={openFullscreen}
          style={{ cursor: "pointer" }}
        >
          <div className="vvp-co__feed-footer">
            <Badge
              color="accent"
              size="md"
              icon={<InstaIcon />}
              style={{ pointerEvents: "none" }}
            >
              {badgeLabel}
            </Badge>
            {/* Right-aligned like the article cards' footer meta:
                date | copy-link button. */}
            <span className="vvp-co__feed-footer-meta">
              <MetaText
                className="vvp-co__feed-date"
                style={{ pointerEvents: "none" }}
              >
                {date}
              </MetaText>
              <span className="vvp-co__feed-footer-sep" aria-hidden="true">
                |
              </span>
              <CopyLinkButton link={permalink} />
            </span>
          </div>
        </div>
      </div>

      {isFullscreen && (
        <div
          // Close only on a click on the backdrop itself. Clicks inside the
          // content must keep bubbling to the document, where Plausible's
          // outbound-link tracking listens — so no stopPropagation below.
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreen(false);
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(0,0,0,0.95)",
            zIndex: 99999,
            overflowY: "auto",
            display: "block",
          }}
        >
          <button
            onClick={() => setFullscreen(false)}
            style={{
              position: "fixed",
              top: 20,
              right: 30,
              background: "rgba(255,255,255,0.1)",
              border: "none",
              color: "white",
              fontSize: 32,
              cursor: "pointer",
              zIndex: 100000,
              width: 48,
              height: 48,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            &times;
          </button>

          <div
            style={{
              margin: "0 auto",
              width: "100%",
              maxWidth: 700,
              padding: "100px 20px 40px",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            <InternalSlider
              images={images}
              slides={slides}
              activeIndex={activeIndex}
              setActiveIndex={setActiveIndex}
              isCarousel={isCarousel}
              caption=""
              playingVideos={playingVideos}
              setPlayingVideos={setPlayingVideos}
              onCenterClick={null}
              onVideoPlay={handleVideoPlay}
              permalink={permalink}
              fullscreen={true}
            />

            <div
              style={{
                background: "var(--vvp-text, #111)",
                padding: "25px 20px",
                borderRadius: 12,
                color: "white",
                marginTop: 25,
                marginBottom: 25,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 15,
                }}
              >
                <Badge color="accent" size="md" icon={<InstaIcon />}>
                  {badgeLabel}
                </Badge>

                <a
                  href={permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: "var(--vvp-primary-muted, #307ea4)",
                    textDecoration: "none",
                    fontSize: 13,
                    fontWeight: "bold",
                  }}
                >
                  Auf Instagram ansehen ↗
                </a>
              </div>
              <p
                className="vvp-co__insta-fullscreen-caption"
                style={{
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6,
                  fontSize: 15,
                  margin: 0,
                }}
              >
                {parseCaption(caption)}
              </p>
              <div
                style={{
                  marginTop: 20,
                  color: "var(--vvp-text-muted, #666)",
                  fontSize: 13,
                }}
              >
                {date}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
