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
      message: "Camera permission was denied. Allow camera access in browser settings, photograph the label, or tap a shelf item.",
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
      message: "No camera found on this device. Type the barcode, photograph a label, or tap a demo shelf item.",
    };
  }
  return {
    kind: "generic",
    message: `Camera unavailable${msg ? ` (${msg})` : ""}. Type the barcode or tap a demo shelf item.`,
  };
}

export function CameraViewfinder({
  active,
  continuous = false,
  onDetected,
  onPhotoFallback,
  onFallbackAction,
  fallbackActionLabel = "Use demo products",
}: {
  active: boolean;
  continuous?: boolean;
  onDetected: (barcode: string) => void;
  onPhotoFallback?: () => void;
  onFallbackAction?: () => void;
  fallbackActionLabel?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [error, setError] = useState<{ kind: CameraErrorKind; message: string } | null>(null);
  const [engine, setEngine] = useState<"native" | "zxing" | null>(null);
  const [flashActive, setFlashActive] = useState(false);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let flashTimer: ReturnType<typeof setTimeout> | null = null;
    let zxingControls: { stop: () => void } | null = null;

    const cleanup = () => {
      mounted = false;
      if (timer) clearInterval(timer);
      if (flashTimer) clearTimeout(flashTimer);
      zxingControls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };

    const triggerHit = (code: string) => {
      setFlashActive(true);
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        if (mounted) setFlashActive(false);
      }, 200);

      if (!continuous) {
        cleanup();
        setTimeout(() => onDetectedRef.current(code), 140);
      } else {
        onDetectedRef.current(code);
      }
    };

    const start = async () => {
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError({
          kind: "no_camera",
          message: "No camera found on this device. Type the barcode, photograph a label, or tap a demo shelf item.",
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
          if (!mounted) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          await video.play();

          const detector = new window.BarcodeDetector({ formats: [...SUPPORTED_FORMATS] });
          timer = setInterval(async () => {
            if (!mounted || !videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const hits = await detector.detect(videoRef.current);
              const raw = hits.find((h) => h.rawValue && /^\d{6,14}$/.test(h.rawValue))?.rawValue;
              if (raw && mounted) {
                triggerHit(raw);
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
        if (!mounted) return;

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
            if (text && /^\d{6,14}$/.test(text) && mounted) {
              triggerHit(text);
            }
          },
        );
      } catch (err) {
        if (!mounted) return;
        setError(classifyCameraError(err));
      }
    };

    void start();
    return cleanup;
  }, [active, continuous]);

  if (error) {
    return (
      <div className="aisle-scanner-frame aisle-scanner-frame--error" data-testid={`camera-error-${error.kind}`} role="alert">
        <span className="aisle-scanner-corner-tag">Point at the barcode</span>
        <div className="aisle-scanner-error-inner">
          <p style={{ margin: "0 0 12px" }}>{error.message}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {onPhotoFallback && (
              <button type="button" className="aisle-btn-primary" onClick={onPhotoFallback}>
                <FileText size={16} aria-hidden />
                <span>Photograph ingredients label</span>
              </button>
            )}
            {onFallbackAction && (
              <button type="button" className="aisle-btn-ghost" onClick={onFallbackAction}>
                {fallbackActionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="aisle-scanner-frame" data-testid="camera-viewfinder">
      <video ref={videoRef} playsInline muted autoPlay className="aisle-scanner-video" />
      <span className="aisle-scanner-corner-tag">Point at the barcode</span>
      {engine && <span className="aisle-scanner-engine-tag">{engine === "native" ? "Native" : "ZXing"}</span>}
      <div className="aisle-scanner-reticle" aria-hidden>
        <div className="aisle-scanner-line" />
      </div>
      {flashActive && <div className="aisle-scanner-flash" aria-hidden data-testid="camera-flash" />}
    </div>
  );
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="aisle-modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan a barcode">
      <div className="aisle-modal">
        <div className="aisle-modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Camera size={20} aria-hidden />
            <h2 className="aisle-modal__title">Scan barcode</h2>
          </div>
          <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close scanner">
            <X size={18} />
          </button>
        </div>

        <CameraViewfinder
          active={open}
          continuous={false}
          onDetected={onDetected}
          onPhotoFallback={
            onPhotoFallback
              ? () => {
                  onClose();
                  onPhotoFallback();
                }
              : undefined
          }
          onFallbackAction={onClose}
          fallbackActionLabel="Use demo products"
        />

        <p className="aisle-muted" style={{ margin: "10px 0 0" }}>
          Point the camera at an EAN-13, EAN-8, UPC-A, or UPC-E grocery barcode.
        </p>
      </div>
    </div>
  );
}
