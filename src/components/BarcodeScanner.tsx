import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

const SUPPORTED_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export function BarcodeScannerModal({
  open,
  onClose,
  onDetected,
}: {
  open: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<"native" | "zxing" | null>(null);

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
        setError("Camera access is not available in this browser. Type a barcode below instead.");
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
        const msg = err instanceof Error ? err.message : "Could not open camera";
        setError(`Camera unavailable (${msg}). You can still type a barcode or pick a demo item.`);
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
            {engine && <span className="aisle-pill-subtle">{engine === "native" ? "Native" : "ZXing"}</span>}
          </div>
          <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close scanner">
            <X size={20} />
          </button>
        </div>

        {error ? (
          <div className="aisle-scanner-error">{error}</div>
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
