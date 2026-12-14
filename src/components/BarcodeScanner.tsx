import { useEffect, useRef, useState } from "react";
import { Camera, FileText, X } from "lucide-react";

const SUPPORTED_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export type CameraErrorKind = "denied" | "no_camera" | "generic";

function classifyCameraError(err: unknown): { kind: CameraErrorKind; message: string } {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || /permission|denied/i.test(msg)) {
    return {
      kind: "denied",
      message: "Camera permission was denied. Allow camera access in your browser settings, or photograph the ingredients label / try a demo product instead.",
    };
  }
  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    name === "OverconstrainedError" ||
    /not found|no camera|requested device not found/i.test(msg)
  ) {
    return {
      kind: "no_camera",
      message: "No camera was found on this device. You can upload a photo of the ingredients label, type a barcode, or try a demo product.",
    };
  }
  return {
    kind: "generic",
    message: `Camera unavailable${msg ? ` (${msg})` : ""}. You can upload a photo of the ingredients label, type a barcode, or try a demo product.`,
  };
}

export function BarcodeScannerModal({
  open,
  onClose,
  onDetected,
  onPhotoFallback,
}: {
  open: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
  onPhotoFallback?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<{ kind: CameraErrorKind; message: string } | null>(null);
  const [engine, setEngine] = useState<"native" | "zxing" | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let zxingControls: { stop: () => void } | null = null;

    const cleanup = () => {
      active = false;
      if (timer) clearInterval(timer);
      zxingControls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };

    const start = async () => {
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError({
          kind: "no_camera",
          message: "No camera API is available in this browser. Upload a photo of the ingredients label, type a barcode, or try a demo product.",
        });
        return;
      }

      try {
        if (typeof window.BarcodeDetector === "function") {
          setEngine("native");
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          await video.play();

          const detector = new window.BarcodeDetector({ formats: [...SUPPORTED_FORMATS] });
          timer = setInterval(async () => {
            if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const hits = await detector.detect(videoRef.current);
              const raw = hits.find((h) => h.rawValue && /^\d{6,14}$/.test(h.rawValue))?.rawValue;
              if (raw && active) {
                cleanup();
                onDetected(raw);
              }
            } catch {
              // Ignore transient frame decode errors
            }
          }, 150);
          return;
        }

        // Fallback: @zxing/browser
        setEngine("zxing");
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import("@zxing/browser"),
          import("@zxing/library"),
        ]);
        if (!active) return;

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
        ]);
        const reader = new BrowserMultiFormatReader(hints);
        const video = videoRef.current;
        if (!video) return;

        zxingControls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          video,
          (result) => {
            const text = result?.getText();
            if (text && /^\d{6,14}$/.test(text) && active) {
              cleanup();
              onDetected(text);
            }
          },
        );
      } catch (err) {
        if (!active) return;
        setError(classifyCameraError(err));
      }
    };

    void start();
    return cleanup;
  }, [open, onDetected]);

  if (!open) return null;

  return (
    <div className="aisle-modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan a barcode">
      <div className="aisle-modal">
        <div className="aisle-modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Camera size={20} aria-hidden />
            <strong>Scan barcode</strong>
            {engine && !error && (
              <span className="aisle-pill-subtle">{engine === "native" ? "Native" : "ZXing"}</span>
            )}
          </div>
          <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close scanner">
            <X size={20} />
          </button>
        </div>

        {error ? (
          <div className="aisle-scanner-error" data-testid={`camera-error-${error.kind}`} role="alert">
            <p style={{ margin: "0 0 12px" }}>{error.message}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {onPhotoFallback && (
                <button
                  type="button"
                  className="aisle-search-btn"
                  onClick={() => {
                    onClose();
                    onPhotoFallback();
                  }}
                >
                  <FileText size={16} aria-hidden />
                  <span>Photograph ingredients label</span>
                </button>
              )}
              <button type="button" className="aisle-btn-ghost" onClick={onClose}>
                Use demo / recorded answers
              </button>
            </div>
          </div>
        ) : (
          <div className="aisle-scanner-frame">
            <video ref={videoRef} playsInline muted autoPlay className="aisle-scanner-video" />
            <div className="aisle-scanner-reticle" aria-hidden />
          </div>
        )}

        <p className="aisle-muted" style={{ margin: "10px 0 0", fontSize: "0.85rem" }}>
          Point the camera at an EAN-13, EAN-8, UPC-A, or UPC-E grocery barcode.
        </p>
      </div>
    </div>
  );
}
