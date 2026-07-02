/**
 * Platform contract file — do not restructure.
 *
 * This file is part of the contract between the slides artifact and
 * the surrounding workspace tooling (preview, thumbnails, exports).
 * Reorganizing it, swapping the router, or changing the structure
 * of `AllSlides` can quietly break that tooling even when the page
 * still looks correct in the preview.
 *
 * Agents: see the slides skill `<workspace_contract>` for the full
 * rules, and `references/visual_qa.md` → "Platform contract sanity
 * check" if this file has been hand-edited and needs repair.
 */

import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";

import { slides } from "@/slideLoader";

function getSlideIndex(pathname: string): number {
  const match = pathname.match(/^\/slide(\d+)$/);
  if (!match) return -1;
  const position = parseInt(match[1], 10);
  return slides.findIndex((s) => s.position === position);
}

function SlideEditor() {
  const [location, navigate] = useLocation();
  const currentIndex = getSlideIndex(location);

  // In the workspace, the slide iframe is nested inside another iframe,
  // so window.parent !== window.parent.parent. In the deployed SlideViewer,
  // the parent is the top-level window, so they're equal. Disable local
  // navigation only in the workspace — the parent owns it there.
  const navigationDisabledRef = useRef(window.parent !== window.parent.parent);
  const touchHandledRefStable = useRef(false);

  useEffect(() => {
    if (currentIndex === -1) return;
    window.parent.postMessage(
      { type: "slideChanged", position: slides[currentIndex].position },
      "*",
    );
  }, [currentIndex]);

  useEffect(() => {
    if (currentIndex === -1) return;

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (navigationDisabledRef.current) return;
      if (event.key === " ") {
        event.preventDefault();
      }
      if (event.key === "Escape") {
        navigate(`/slide${slides[0].position}`);
        return;
      }
      if ((event.key === "ArrowLeft" || event.key === "ArrowUp") && currentIndex > 0) {
        navigate(`/slide${slides[currentIndex - 1].position}`);
      }
      if (
        (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === " ") &&
        currentIndex < slides.length - 1
      ) {
        navigate(`/slide${slides[currentIndex + 1].position}`);
      }
    };

    const INTERACTIVE =
      "a,button,video,audio,input,select,textarea,details,summary,iframe,svg,canvas," +
      '[role="button"],[contenteditable="true"]';

    const isInteractive = (target: EventTarget | null) =>
      (target as HTMLElement | null)?.closest?.(INTERACTIVE);

    const touchHandledRef = touchHandledRefStable;

    const onClick = (event: MouseEvent) => {
      if (touchHandledRef.current) {
        touchHandledRef.current = false;
        return;
      }
      if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
      if (isInteractive(event.target)) return;

      if (navigationDisabledRef.current) {
        window.parent.postMessage({ type: "advanceSlide" }, "*");
        return;
      }

      if (currentIndex < slides.length - 1) {
        navigate(`/slide${slides[currentIndex + 1].position}`);
      }
    };

    let touchStartX = 0;
    let touchStartY = 0;
    let touchTarget: EventTarget | null = null;

    const onTouchStart = (event: TouchEvent) => {
      touchHandledRef.current = false;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      touchTarget = event.target;
    };

    const onTouchEnd = (event: TouchEvent) => {
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);

      // Horizontal swipe: at least 50px, more horizontal than vertical
      const isSwipe = adx >= 50 && adx > ady;

      if (isSwipe) {
        touchHandledRef.current = true;
        if (navigationDisabledRef.current) {
          window.parent.postMessage({ type: "advanceSlide" }, "*");
          return;
        }
        // Swipe right (dx > 0) → previous slide; swipe left (dx < 0) → next slide
        if (dx > 0 && currentIndex > 0) {
          navigate(`/slide${slides[currentIndex - 1].position}`);
        } else if (dx < 0 && currentIndex < slides.length - 1) {
          navigate(`/slide${slides[currentIndex + 1].position}`);
        }
        return;
      }

      // Tap: small movement only
      if (adx >= 10 || ady >= 10) return;
      if (isInteractive(touchTarget)) return;
      touchHandledRef.current = true;

      if (navigationDisabledRef.current) {
        window.parent.postMessage({ type: "advanceSlide" }, "*");
        return;
      }

      const fraction = touchStartX / window.innerWidth;
      if (fraction < 0.4 && currentIndex > 0) {
        navigate(`/slide${slides[currentIndex - 1].position}`);
      } else if (fraction >= 0.4 && currentIndex < slides.length - 1) {
        navigate(`/slide${slides[currentIndex + 1].position}`);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("click", onClick);
    window.addEventListener("touchstart", onTouchStart);
    window.addEventListener("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("click", onClick);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [currentIndex, navigate]);

  return (
    <div className="select-none">
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          style={{ display: index === currentIndex ? "block" : "none" }}
        >
          <slide.Component />
        </div>
      ))}
    </div>
  );
}

// Do not rewrite this component. Each slide must remain wrapped in
// `<div className="slide">` sized 1920×1080 — the class name and
// dimensions are part of the platform contract. See the file-level
// banner above for context.
function AllSlides() {
  return (
    <div className="bg-black">
      {slides.map((slide) => (
        <div
          key={slide.id}
          className="slide relative aspect-video overflow-hidden"
          style={{ width: "1920px", height: "1080px" }}
        >
          <div className="h-full w-full [&_.h-screen]:!h-full [&_.w-screen]:!w-full">
            <slide.Component />
          </div>
        </div>
      ))}
    </div>
  );
}

// This component is used for the deployed view at `/`
function SlideViewer() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);

  const [dims, setDims] = useState(() => ({
    width: Math.min(window.innerWidth, window.innerHeight * (16 / 9)),
    height: Math.min(window.innerHeight, window.innerWidth * (9 / 16)),
  }));

  useEffect(() => {
    const update = () => {
      setDims({
        width: Math.min(window.innerWidth, window.innerHeight * (16 / 9)),
        height: Math.min(window.innerHeight, window.innerWidth * (9 / 16)),
      });
    };
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const navigateTo = (index: number) => {
    if (index < 0 || index >= slides.length) return;
    setCurrentIndex(index);
    iframeRef.current?.contentWindow?.postMessage(
      { type: "navigateToSlide", position: slides[index].position },
      "*",
    );
  };

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "n" || event.key === "N") {
        setNotesOpen((prev) => !prev);
        return;
      }
      const forwarded = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Escape"];
      if (!forwarded.includes(event.key)) return;
      if (event.key === " ") event.preventDefault();
      if (event.key === "Escape") {
        navigateTo(0);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        setCurrentIndex((prev) => {
          const next = Math.max(0, prev - 1);
          iframeRef.current?.contentWindow?.postMessage(
            { type: "navigateToSlide", position: slides[next].position },
            "*",
          );
          return next;
        });
      } else {
        setCurrentIndex((prev) => {
          const next = Math.min(slides.length - 1, prev + 1);
          iframeRef.current?.contentWindow?.postMessage(
            { type: "navigateToSlide", position: slides[next].position },
            "*",
          );
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "slideChanged" && typeof event.data.position === "number") {
        const idx = slides.findIndex((s) => s.position === event.data.position);
        if (idx !== -1) setCurrentIndex(idx);
      } else if (event.data?.type === "advanceSlide") {
        setCurrentIndex((prev) => {
          const next = Math.min(slides.length - 1, prev + 1);
          iframeRef.current?.contentWindow?.postMessage(
            { type: "navigateToSlide", position: slides[next].position },
            "*",
          );
          return next;
        });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const firstPosition = slides.length > 0 ? slides[0].position : 1;
  const currentSlide = slides[currentIndex];
  const notes = currentSlide?.speakerNotes ?? "";

  return (
    <div
      className="slide-viewer h-screen w-screen overflow-hidden bg-black flex flex-col items-center justify-center"
      onClick={() => iframeRef.current?.focus()}
    >
      <iframe
        ref={iframeRef}
        src={`${base}/slide${firstPosition}`}
        style={{ width: dims.width, height: dims.height, border: "none", flexShrink: 0 }}
        onLoad={() => iframeRef.current?.focus()}
        title="Slide viewer"
      />

      <button
        onClick={(e) => { e.stopPropagation(); setNotesOpen((prev) => !prev); }}
        title="Toggle speaker notes (N)"
        style={{
          position: "fixed",
          bottom: notesOpen ? "calc(11rem + 8px)" : "12px",
          right: "16px",
          zIndex: 50,
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 12px",
          borderRadius: "6px",
          fontSize: "12px",
          fontFamily: "sans-serif",
          fontWeight: 600,
          cursor: "pointer",
          border: "1px solid rgba(255,255,255,0.25)",
          background: notesOpen ? "rgba(250,204,21,0.15)" : "rgba(255,255,255,0.08)",
          color: notesOpen ? "#fcd34d" : "rgba(255,255,255,0.6)",
          backdropFilter: "blur(4px)",
          transition: "bottom 0.2s ease, background 0.15s ease, color 0.15s ease",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
          <polyline points="10 9 9 9 8 9"/>
        </svg>
        Notes
        <span style={{ opacity: 0.5, fontWeight: 400 }}>[N]</span>
      </button>

      {notesOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            height: "11rem",
            background: "rgba(10,10,20,0.92)",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            backdropFilter: "blur(8px)",
            zIndex: 40,
            display: "flex",
            flexDirection: "column",
            padding: "12px 20px 16px",
            gap: "6px",
          }}
        >
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexShrink: 0,
          }}>
            <span style={{
              fontSize: "11px",
              fontFamily: "sans-serif",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#fcd34d",
            }}>
              Speaker Notes
            </span>
            <span style={{
              fontSize: "11px",
              fontFamily: "sans-serif",
              color: "rgba(255,255,255,0.35)",
            }}>
              Slide {currentIndex + 1} / {slides.length} — {currentSlide?.title}
            </span>
          </div>
          <div style={{
            flex: 1,
            overflowY: "auto",
            fontSize: "13px",
            lineHeight: "1.6",
            fontFamily: "sans-serif",
            color: "rgba(255,255,255,0.82)",
          }}>
            {notes || <em style={{ color: "rgba(255,255,255,0.3)" }}>No notes for this slide.</em>}
          </div>
          <div style={{
            flexShrink: 0,
            display: "flex",
            gap: "16px",
            justifyContent: "flex-end",
            paddingTop: "4px",
          }}>
            <button
              onClick={() => navigateTo(currentIndex - 1)}
              disabled={currentIndex === 0}
              style={{
                padding: "4px 12px",
                borderRadius: "4px",
                fontSize: "12px",
                fontFamily: "sans-serif",
                cursor: currentIndex === 0 ? "not-allowed" : "pointer",
                opacity: currentIndex === 0 ? 0.3 : 0.7,
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
              }}
            >
              ← Prev
            </button>
            <button
              onClick={() => navigateTo(currentIndex + 1)}
              disabled={currentIndex === slides.length - 1}
              style={{
                padding: "4px 12px",
                borderRadius: "4px",
                fontSize: "12px",
                fontFamily: "sans-serif",
                cursor: currentIndex === slides.length - 1 ? "not-allowed" : "pointer",
                opacity: currentIndex === slides.length - 1 ? 0.3 : 0.7,
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
              }}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [location, navigate] = useLocation();

  // DO NOT edit this useEffect - redirects unknown routes to the first slide.
  // The "/" and "/allslides" routes are handled separately below.
  useEffect(() => {
    if (
      location !== "/" &&
      location !== "/allslides" &&
      getSlideIndex(location) === -1
    ) {
      if (slides.length > 0) {
        navigate(`/slide${slides[0].position}`, { replace: true });
      }
    }
  }, [location, navigate]);

  // DO NOT edit this useEffect - allows the parent frame to navigate
  // between slides via postMessage so it can avoid changing the iframe
  // src (which causes a white flash).
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.data?.type === "navigateToSlide" &&
        typeof event.data.position === "number" &&
        slides.some((s) => s.position === event.data.position)
      ) {
        navigate(`/slide${event.data.position}`);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  if (location === "/") return <SlideViewer />;
  if (location === "/allslides") return <AllSlides />;
  return <SlideEditor />;
}
