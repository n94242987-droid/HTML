import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ScanFace } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import {
  analyzeFrameQuality,
  averageDescriptors,
  computeDescriptorFromCanvas,
  FrameQualityMetrics,
  generateSeededDescriptor,
} from '../utils/biometrics';
import { ThemeToggle } from '../components/ThemeToggle';

const CAPTURE_STEPS = [
  { id: 1, title: 'Look straight', hint: 'Center your face inside the oval frame' },
  { id: 2, title: 'Turn slightly left', hint: 'Rotate your head ~15° to the left' },
  { id: 3, title: 'Turn slightly right', hint: 'Rotate your head ~15° to the right' },
  { id: 4, title: 'Tilt up', hint: 'Lift your chin slightly while facing forward' },
  { id: 5, title: 'Smile', hint: 'Hold a natural smile for the final vector' },
];

export const FaceEnrollmentView: React.FC = () => {
  const { currentUser, navigate, submitFaceEnrollment, pushToast } = useFaceMark();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [consent, setConsent] = useState(currentUser?.enrollmentStatus === 'approved');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFallback, setCameraFallback] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedVectors, setCapturedVectors] = useState<number[][]>([]);
  const [capturedPreviews, setCapturedPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [quality, setQuality] = useState<FrameQualityMetrics>({
    singleFace: true,
    goodLighting: true,
    faceCentered: true,
    sharpFocus: true,
    brightness: 142,
  });

  const currentStepIndex = Math.min(capturedVectors.length, CAPTURE_STEPS.length - 1);
  const allCaptured = capturedVectors.length >= CAPTURE_STEPS.length;

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || cameraFallback || !cameraReady) return undefined;
    const id = window.setInterval(() => {
      setQuality(analyzeFrameQuality(videoRef.current));
    }, 900);
    return () => window.clearInterval(id);
  }, [cameraActive, cameraFallback, cameraReady]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
    setCameraReady(false);
  };

  const formatCameraError = (err: unknown): string => {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        return 'Camera permission was blocked. Allow camera access in your browser address bar or open the app in a standalone tab.';
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        return 'No camera device was detected on this system.';
      }
      if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        return 'Your camera is currently being used by another application or tab.';
      }
      if (err.name === 'SecurityError') {
        return 'Camera access requires HTTPS and permission from the hosting frame.';
      }
    }
    return 'Unable to access your webcam in this browser context.';
  };

  const openCamera = async () => {
    if (!consent) {
      pushToast('warning', 'Please accept biometric consent before opening the camera.');
      return;
    }
    setCameraError(null);
    setCameraFallback(false);
    setCameraReady(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'Your browser does not support webcam capture here (mediaDevices API unavailable).';
      setCameraError(msg);
      setCameraFallback(true);
      setCameraActive(false);
      pushToast('warning', msg);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = stream;
      setCameraActive(true);

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          video
            .play()
            .then(() => setCameraReady(true))
            .catch(() => setCameraReady(true));
        };
        await video.play().catch(() => {});
        if (video.readyState >= 2) setCameraReady(true);
      }
    } catch (err) {
      const msg = formatCameraError(err);
      setCameraError(msg);
      setCameraFallback(true);
      setCameraActive(false);
      pushToast('warning', msg);
    }
  };

  const handleCaptureAngle = (useSimulation = false) => {
    if (allCaptured) return;
    let vec: number[];
    let previewUrl = '';

    if (!useSimulation && cameraActive && !cameraFallback && videoRef.current && videoRef.current.readyState >= 2) {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Mirror horizontally to match the preview
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        previewUrl = canvas.toDataURL('image/jpeg', 0.7);
      }
      vec = computeDescriptorFromCanvas(canvas);
    } else {
      const seedBase = currentUser ? currentUser.id.length * 37 + capturedVectors.length : capturedVectors.length;
      vec = generateSeededDescriptor(seedBase + 101);
    }

    setCapturedVectors((prev) => [...prev, vec]);
    setCapturedPreviews((prev) => [...prev, previewUrl]);
  };

  const handleSubmit = async () => {
    if (!allCaptured || submitting) return;
    setSubmitting(true);
    try {
      const averaged = averageDescriptors(capturedVectors);
      await submitFaceEnrollment(averaged, capturedVectors.length);
      stopCamera();
      navigate('dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  const badgeLabel = allCaptured
    ? 'Ready to Submit'
    : cameraActive && cameraReady
      ? `Live Camera · ${capturedVectors.length}/5`
      : cameraError
        ? 'Camera Blocked'
        : consent
          ? 'Consent Granted'
          : 'Pending Consent';

  const badgeTone = allCaptured
    ? 'text-success'
    : cameraActive && cameraReady
      ? 'text-success'
      : cameraError
        ? 'text-warning'
        : consent
          ? 'text-light-secondary dark:text-dark-secondary'
          : 'text-warning';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <header className="px-6 py-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              navigate('dashboard');
            }}
            aria-label="Back to dashboard"
            className="inline-flex items-center justify-center w-[42px] h-[42px] rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-headline font-bold text-[22px] sm:text-[24px]">Enroll Your Face</h1>
            <p className="text-[13px] sm:text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Only 128-dimension numeric descriptors are saved. Temporary preview frames stay only
              in your browser memory.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-[13px] font-semibold whitespace-nowrap ${badgeTone}`}>
            {badgeLabel}
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera Viewport */}
        <section className="lg:col-span-7 p-6 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-2xl bg-dark-surface-container-lowest border border-dark-outline-variant/60 aspect-video flex flex-col items-center justify-center p-6">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] transition-opacity duration-200 ${
                cameraActive && !cameraFallback ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />

            {cameraActive && !cameraFallback && (
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />
            )}

            {/* Clear face guide oval without blocking the live video */}
            <div
              className={`relative z-10 w-40 h-52 sm:w-44 sm:h-56 rounded-full border-2 border-dashed flex items-center justify-center pointer-events-none ${
                allCaptured
                  ? 'border-success bg-dark-surface-container-lowest/40'
                  : cameraActive && !cameraFallback
                    ? 'border-dark-secondary/90'
                    : 'border-dark-secondary bg-dark-surface-container-lowest/30'
              }`}
            >
              {allCaptured ? (
                <CheckCircle2 className="w-16 h-16 text-success" />
              ) : (
                !cameraActive && (
                  <ScanFace className="w-16 h-16 text-dark-secondary" strokeWidth={1.5} />
                )
              )}
            </div>

            <div className="relative z-10 mt-auto text-center pt-3">
              <p className="font-headline font-semibold text-[16px] text-white">
                {allCaptured
                  ? 'All 5 angles captured'
                  : cameraError
                    ? 'Camera Preview Unavailable'
                    : `Step ${currentStepIndex + 1} of 5: ${CAPTURE_STEPS[currentStepIndex].title}`}
              </p>
              <p className="text-[13px] text-slate-300 max-w-md">
                {allCaptured
                  ? 'Averaged 128-D vector ready for admin review'
                  : cameraError
                    ? cameraError
                    : CAPTURE_STEPS[currentStepIndex].hint}
              </p>
            </div>
          </div>

          {/* Local Captured Angle Thumbnails (never uploaded) */}
          {capturedPreviews.some(Boolean) && (
            <div className="grid grid-cols-5 gap-2">
              {CAPTURE_STEPS.map((step, idx) => {
                const src = capturedPreviews[idx];
                return (
                  <div
                    key={step.id}
                    className="aspect-[4/3] rounded-xl overflow-hidden border border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-dark-surface-container-lowest flex items-center justify-center"
                  >
                    {src ? (
                      <img
                        src={src}
                        alt={`Captured angle ${step.id}: ${step.title}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {step.id}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Quality Checks */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Single Face', ok: quality.singleFace },
              { label: 'Good Lighting', ok: quality.goodLighting },
              { label: 'Face Centered', ok: quality.faceCentered },
              { label: 'Sharp Focus', ok: quality.sharpFocus },
            ].map((check) => (
              <div
                key={check.label}
                className="p-3 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high/60 flex items-center gap-2"
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${check.ok ? 'text-success' : 'text-warning'}`}
                />
                <span className="text-[12px] font-semibold truncate">{check.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Consent & Guided Samples */}
        <section className="lg:col-span-5 p-6 sm:p-7 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex flex-col gap-5">
          <h2 className="font-headline font-semibold text-[20px]">Biometric Consent &amp; Samples</h2>

          <label className="p-4 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container-high/60 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 rounded border-dark-outline text-dark-primary-container focus:ring-dark-secondary"
            />
            <span className="text-[13px] leading-relaxed">
              I consent to storing my face data (numeric 128-D descriptors only) for attendance
              verification.
            </span>
          </label>

          <div className="flex flex-col gap-2">
            {CAPTURE_STEPS.map((step, idx) => {
              const done = idx < capturedVectors.length;
              const active = idx === capturedVectors.length && !allCaptured;
              return (
                <div
                  key={step.id}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high/45"
                >
                  <span className="text-[14px]">
                    {step.id}. {step.title}
                  </span>
                  <span
                    className={`text-[12px] font-semibold ${
                      done
                        ? 'text-success'
                        : active
                          ? 'text-light-secondary dark:text-dark-secondary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {done ? 'Captured' : active ? 'Ready' : 'Queued'}
                  </span>
                </div>
              );
            })}
          </div>

          {!cameraActive && !allCaptured && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={openCamera}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-lg cursor-pointer"
              >
                <Camera className="w-[18px] h-[18px]" />
                <span>{cameraError ? 'Retry Camera Access' : 'Open Camera & Capture'}</span>
              </button>
              {cameraError && (
                <button
                  type="button"
                  onClick={() => handleCaptureAngle(true)}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer"
                >
                  Simulate Angle {currentStepIndex + 1} of 5 (Demo Mode)
                </button>
              )}
            </div>
          )}

          {cameraActive && !allCaptured && (
            <button
              type="button"
              onClick={() => handleCaptureAngle(false)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-lg cursor-pointer"
            >
              <ScanFace className="w-[18px] h-[18px]" />
              <span>Capture Angle {currentStepIndex + 1} of 5</span>
            </button>
          )}

          {allCaptured && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="w-full min-h-[46px] px-6 rounded-xl bg-success text-on-success font-semibold text-[14px] shadow-lg cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Descriptors for Approval'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCapturedVectors([]);
                  setCapturedPreviews([]);
                }}
                className="w-full min-h-[40px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high text-[13px] font-semibold cursor-pointer"
              >
                Retake All Samples
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
