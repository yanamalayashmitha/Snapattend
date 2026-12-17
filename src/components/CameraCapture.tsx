import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Upload,
  AlertCircle,
  RefreshCw,
  Settings,
  Video,
  CheckCircle2,
  ShieldAlert,
  Lock,
  ChevronDown,
  Pause,
  Play,
} from 'lucide-react';

export type CameraStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'permission_denied'
  | 'not_found'
  | 'busy'
  | 'insecure_origin'
  | 'error';

interface CameraCaptureProps {
  onCapture: (base64Image: string) => void;
  isLoading?: boolean;
  buttonText?: string;
  autoStart?: boolean;
  mode?: 'manual' | 'continuous' | string;
  scanIntervalMs?: number;
}

const PREFERRED_DEVICE_KEY = 'preferred_camera_device_id';

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  onCapture,
  isLoading = false,
  buttonText = 'Capture and Scan',
  autoStart = true,
  mode = 'manual',
  scanIntervalMs = 2200,
}) => {
  const isContinuous = mode === 'continuous';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const requestSeqRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const onCaptureRef = useRef(onCapture);
  const isLoadingRef = useRef(isLoading);

  useEffect(() => {
    onCaptureRef.current = onCapture;
  }, [onCapture]);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    return localStorage.getItem(PREFERRED_DEVICE_KEY) || '';
  });
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [autoScanEnabled, setAutoScanEnabled] = useState<boolean>(true);

  const stopStream = useCallback((invalidatePending = false) => {
    if (invalidatePending) {
      requestSeqRef.current += 1;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          console.warn('Error stopping track:', e);
        }
      });
      streamRef.current = null;
    }

    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // ignore pause errors
      }
      videoRef.current.srcObject = null;
    }

    if (isMountedRef.current) {
      setIsCameraReady(false);
    }
  }, []);

  const refreshDevices = useCallback(async (activeDeviceId?: string) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevs = allDevices.filter((d) => d.kind === 'videoinput');
      if (!isMountedRef.current) return;

      setDevices(videoDevs);

      const stored = localStorage.getItem(PREFERRED_DEVICE_KEY) || '';
      if (stored && videoDevs.length > 0 && !videoDevs.some((d) => d.deviceId === stored)) {
        localStorage.removeItem(PREFERRED_DEVICE_KEY);
        if (activeDeviceId) {
          setSelectedDeviceId(activeDeviceId);
        } else {
          setSelectedDeviceId(videoDevs[0]?.deviceId || '');
        }
      } else if (activeDeviceId && videoDevs.some((d) => d.deviceId === activeDeviceId)) {
        setSelectedDeviceId(activeDeviceId);
      } else if (!stored && videoDevs.length > 0 && videoDevs[0].deviceId) {
        setSelectedDeviceId((prev) => prev || videoDevs[0].deviceId);
      }
    } catch (err) {
      console.warn('Failed to enumerate media devices:', err);
    }
  }, []);

  const markVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isMountedRef.current || !streamRef.current) return false;
    if (video.readyState >= 2 || (video.videoWidth > 0 && video.videoHeight > 0)) {
      setIsCameraReady(true);
      setStatus('ready');
      return true;
    }
    return false;
  }, []);

  const attachStreamToVideo = useCallback(
    async (stream: MediaStream, seq: number) => {
      const video = videoRef.current;
      if (!video) return;

      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }

      const tryPlay = async () => {
        if (!isMountedRef.current || seq !== requestSeqRef.current || !videoRef.current) return;
        try {
          await videoRef.current.play();
        } catch (playErr: any) {
          // Ignore AbortError caused by rapid reloads/StrictMode or handle gracefully
          if (playErr?.name !== 'AbortError') {
            console.warn('Video play warning:', playErr);
          }
        }
        markVideoReady();
      };

      await tryPlay();
    },
    [markVideoReady]
  );

  const startCamera = useCallback(
    async (deviceIdOverride?: string) => {
      const seq = ++requestSeqRef.current;

      if (isMountedRef.current) {
        setStatus('initializing');
        setErrorMessage(null);
        setIsCameraReady(false);
      }

      stopStream(false);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (isMountedRef.current && seq === requestSeqRef.current) {
          const isInsecure =
            typeof window !== 'undefined' &&
            window.isSecureContext === false &&
            window.location.hostname !== 'localhost' &&
            window.location.hostname !== '127.0.0.1';

          if (isInsecure) {
            setStatus('insecure_origin');
            setErrorMessage(
              'Browsers restrict camera access to HTTPS or localhost. Open this app in a secure context or upload a photo below.'
            );
          } else {
            setStatus('error');
            setErrorMessage('Camera API is unavailable in this browser. Please upload an image file below.');
          }
        }
        return;
      }

      const preferredId =
        deviceIdOverride !== undefined
          ? deviceIdOverride
          : localStorage.getItem(PREFERRED_DEVICE_KEY) || '';

      const constraintAttempts: MediaStreamConstraints[] = [];
      if (preferredId) {
        constraintAttempts.push({
          video: {
            deviceId: { exact: preferredId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      }
      constraintAttempts.push({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      constraintAttempts.push({
        video: true,
        audio: false,
      });

      let stream: MediaStream | null = null;
      let lastError: any = null;

      for (let i = 0; i < constraintAttempts.length; i++) {
        if (!isMountedRef.current || seq !== requestSeqRef.current) {
          return;
        }
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraintAttempts[i]);
          break;
        } catch (err: any) {
          lastError = err;
          const errName = err?.name || '';

          // Permission/security failures won't be solved by looser constraints
          if (
            errName === 'NotAllowedError' ||
            errName === 'PermissionDeniedError' ||
            errName === 'SecurityError'
          ) {
            break;
          }

          // If an explicit preferred deviceId failed, clear the stale device preference before retrying
          if (preferredId && i === 0) {
            localStorage.removeItem(PREFERRED_DEVICE_KEY);
            if (isMountedRef.current) {
              setSelectedDeviceId('');
            }
          }
        }
      }

      if (!stream) {
        console.warn('Webcam initialization failed:', lastError);
        if (!isMountedRef.current || seq !== requestSeqRef.current) {
          return;
        }

        const errName = lastError?.name || '';
        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError'
        ) {
          setStatus('permission_denied');
          setErrorMessage(
            'Camera access was denied. Grant permission in your browser settings or upload a photo below.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setStatus('not_found');
          setErrorMessage('No webcam was detected. Connect a camera or upload a photo below.');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setStatus('busy');
          setErrorMessage('Your camera is currently used by another app or tab.');
        } else {
          setStatus('error');
          setErrorMessage(lastError?.message || 'Could not initialize camera. Check camera permissions.');
        }
        setIsCameraReady(false);
        return;
      }

      // If unmounted or superseded while awaiting getUserMedia, release the stream immediately
      if (!isMountedRef.current || seq !== requestSeqRef.current) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }

      streamRef.current = stream;

      const activeTrackSettings = stream.getVideoTracks()[0]?.getSettings?.();
      const activeDeviceId = activeTrackSettings?.deviceId;

      await attachStreamToVideo(stream, seq);
      await refreshDevices(activeDeviceId);
    },
    [attachStreamToVideo, refreshDevices, stopStream]
  );

  // Initial mount & StrictMode-safe cleanup
  useEffect(() => {
    isMountedRef.current = true;
    if (autoStart && !previewImage) {
      startCamera();
    } else {
      refreshDevices();
    }

    return () => {
      isMountedRef.current = false;
      stopStream(true);
    };
  }, [autoStart]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-sync stream to video element if videoRef mounts or updates after stream is ready
  useEffect(() => {
    if (streamRef.current && videoRef.current && !previewImage) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
      markVideoReady();
    }
  }, [previewImage, status, markVideoReady]);

  // Fallback readiness check while initializing so UI never stays stuck on "Starting Camera..."
  useEffect(() => {
    if (status !== 'initializing' || previewImage) return;

    const timer = window.setInterval(() => {
      if (markVideoReady()) {
        window.clearInterval(timer);
      }
    }, 150);

    return () => window.clearInterval(timer);
  }, [status, previewImage, markVideoReady]);

  // Listen for settings modal permission/device events
  useEffect(() => {
    const handlePermissionGranted = () => {
      if (isMountedRef.current && !previewImage) {
        startCamera();
      }
    };

    const handleDeviceChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ deviceId?: string }>;
      const newId = customEvent.detail?.deviceId;
      if (newId) {
        setSelectedDeviceId(newId);
        if (isMountedRef.current && !previewImage) {
          startCamera(newId);
        }
      }
    };

    window.addEventListener('camera-permission-granted', handlePermissionGranted);
    window.addEventListener('camera-device-changed', handleDeviceChanged);

    return () => {
      window.removeEventListener('camera-permission-granted', handlePermissionGranted);
      window.removeEventListener('camera-device-changed', handleDeviceChanged);
    };
  }, [previewImage, startCamera]);

  const captureFrameDataUrl = useCallback((): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return null;
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const width = video.videoWidth;
    const height = video.videoHeight;

    canvas.width = width;
    canvas.height = height;

    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    return canvas.toDataURL('image/jpeg', 0.92);
  }, []);

  // Continuous auto-scan loop for mode="continuous"
  useEffect(() => {
    if (!isContinuous || !autoScanEnabled || !isCameraReady || previewImage) {
      return;
    }

    const intervalMs = Math.max(1200, scanIntervalMs || 2200);
    const timer = window.setInterval(() => {
      if (!isMountedRef.current || isLoadingRef.current) return;
      const frame = captureFrameDataUrl();
      if (frame) {
        onCaptureRef.current(frame);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isContinuous, autoScanEnabled, isCameraReady, previewImage, scanIntervalMs, captureFrameDataUrl]);

  const capturePhoto = () => {
    if (!isCameraReady || isLoading) return;
    const base64 = captureFrameDataUrl();
    if (!base64) return;

    if (!isContinuous) {
      setPreviewImage(base64);
      stopStream(true);
    }
    onCapture(base64);
  };

  const resetCapture = () => {
    setPreviewImage(null);
    startCamera();
  };

  const handleSelectDevice = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDeviceId = e.target.value;
    setSelectedDeviceId(newDeviceId);
    if (newDeviceId) {
      localStorage.setItem(PREFERRED_DEVICE_KEY, newDeviceId);
      window.dispatchEvent(new CustomEvent('camera-device-changed', { detail: { deviceId: newDeviceId } }));
    } else {
      localStorage.removeItem(PREFERRED_DEVICE_KEY);
    }
    startCamera(newDeviceId);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatus('error');
      setErrorMessage('Only image files (JPG, PNG, WEBP) are supported for biometric scanning.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        const base64 = event.target.result as string;
        if (!isContinuous) {
          setPreviewImage(base64);
          stopStream(true);
        }
        onCapture(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const triggerOpenSettings = () => {
    window.dispatchEvent(new CustomEvent('open-camera-settings'));
  };

  const isLiveActive = (status === 'ready' || status === 'initializing') && !previewImage;

  return (
    <div className="w-full flex flex-col items-center gap-4">
      {/* Viewfinder Frame */}
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-[#060b18] border border-slate-700/60 shadow-lg flex items-center justify-center">
        {/* Keep video element permanently mounted so srcObject & events never race with conditional render */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={markVideoReady}
          onLoadedData={markVideoReady}
          onCanPlay={markVideoReady}
          onPlaying={markVideoReady}
          className={`w-full h-full object-cover scale-x-[-1] transition-opacity duration-200 ${
            isLiveActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />

        {isLiveActive && (
          <>
            {/* Status label */}
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-[#0b142b]/85 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10 text-[11px] font-medium">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isCameraReady ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className={isCameraReady ? 'text-emerald-300' : 'text-amber-300'}>
                {isCameraReady
                  ? isContinuous
                    ? autoScanEnabled
                      ? 'Auto-Scan Live'
                      : 'Camera Ready (Paused)'
                    : 'Camera Ready'
                  : 'Starting Camera...'}
              </span>
            </div>

            {/* Facial Guide Overlay */}
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
              <div className="flex justify-between">
                <div className="w-7 h-7 border-t-2 border-l-2 border-[#bebbfa] rounded-tl-lg" />
                <div className="w-7 h-7 border-t-2 border-r-2 border-[#bebbfa] rounded-tr-lg" />
              </div>

              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-52 sm:w-44 sm:h-56 border border-dashed border-[#bebbfa]/60 rounded-[50%] flex items-end justify-center pb-3">
                <span className="text-[10px] font-medium text-[#eaeafe] bg-[#0b142b]/80 px-2.5 py-0.5 rounded-md border border-white/10">
                  Center face inside frame
                </span>
              </div>

              <div className="flex justify-between">
                <div className="w-7 h-7 border-b-2 border-l-2 border-[#bebbfa] rounded-bl-lg" />
                <div className="w-7 h-7 border-b-2 border-r-2 border-[#bebbfa] rounded-br-lg" />
              </div>
            </div>
          </>
        )}

        {/* Frozen Frame Preview */}
        {previewImage && (
          <div className="absolute inset-0 bg-[#060b18] flex items-center justify-center z-10">
            <img
              src={previewImage}
              alt="Biometric Capture Preview"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute top-3 left-3 bg-[#0b142b]/85 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10 text-[11px] font-medium text-[#eaeafe] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Frame Captured</span>
            </div>
          </div>
        )}

        {/* Loading Overlay (shown cleanly in manual mode; subtle in continuous mode) */}
        {isLoading && !isContinuous && (
          <div className="absolute inset-0 bg-[#060b18]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20">
            <RefreshCw className="w-9 h-9 text-[#9993f5] animate-spin" />
            <p className="text-xs font-medium text-[#eaeafe]">
              Analyzing facial landmarks...
            </p>
          </div>
        )}

        {isLoading && isContinuous && (
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-[#0b142b]/90 backdrop-blur-md px-3 py-1 rounded-lg border border-indigo-400/30 text-[11px] font-medium text-[#eaeafe]">
            <RefreshCw className="w-3 h-3 text-[#9993f5] animate-spin" />
            <span>Verifying...</span>
          </div>
        )}

        {/* Permission / Hardware Fallback */}
        {!isLiveActive && !previewImage && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0b142b] text-slate-200 z-10 space-y-3">
            {status === 'permission_denied' ? (
              <ShieldAlert className="w-9 h-9 text-rose-400" />
            ) : status === 'insecure_origin' ? (
              <Lock className="w-9 h-9 text-amber-400" />
            ) : (
              <AlertCircle className="w-9 h-9 text-[#bebbfa]" />
            )}

            <div className="max-w-xs space-y-1">
              <p className="text-xs font-semibold text-white">
                {status === 'permission_denied'
                  ? 'Camera Permission Blocked'
                  : status === 'insecure_origin'
                  ? 'HTTPS / Secure Context Required'
                  : status === 'busy'
                  ? 'Camera Hardware In Use'
                  : status === 'not_found'
                  ? 'No Camera Detected'
                  : 'Camera Access Required'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {errorMessage || 'Grant camera access to capture a live frame or upload a photo below.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => startCamera()}
                id="retry-camera-btn"
                className="px-3.5 py-2 rounded-xl bg-[#5548d9] hover:bg-[#6e63eb] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera</span>
              </button>
              <button
                type="button"
                onClick={triggerOpenSettings}
                id="open-camera-settings-btn"
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 border border-white/15 transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Camera Settings</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Camera Device Selector */}
      {devices.length > 1 && !previewImage && (
        <div className="w-full flex items-center justify-between gap-2 text-xs">
          <label htmlFor="camera-device-select" className="text-slate-600 dark:text-slate-400 font-medium flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 text-[#5548d9] dark:text-[#bebbfa]" />
            <span>Camera Input</span>
          </label>
          <div className="relative flex-1 max-w-[240px]">
            <select
              id="camera-device-select"
              value={selectedDeviceId}
              onChange={handleSelectDevice}
              className="w-full pl-3 pr-8 py-1.5 bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/25 truncate"
            >
              {devices.map((device, idx) => (
                <option key={device.deviceId || idx} value={device.deviceId}>
                  {device.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      )}

      {/* Action Buttons & Upload Dropzone */}
      <div className="w-full flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 w-full justify-center">
          {!previewImage && (
            <button
              type="button"
              onClick={capturePhoto}
              disabled={!isCameraReady || isLoading}
              id="capture-btn"
              className="flex items-center justify-center gap-2 bg-[#0b142b] hover:bg-[#132042] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white font-semibold text-xs px-6 py-2.5 rounded-xl shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{isCameraReady ? (isContinuous && buttonText === 'Capture and Scan' ? 'Scan Now' : buttonText) : 'Waiting for Camera...'}</span>
            </button>
          )}

          {isContinuous && !previewImage && isCameraReady && (
            <button
              type="button"
              onClick={() => setAutoScanEnabled((prev) => !prev)}
              id="toggle-auto-scan-btn"
              className="flex items-center justify-center gap-1.5 bg-slate-100 dark:bg-[#132042] text-slate-800 dark:text-slate-100 font-semibold text-xs px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors hover:bg-slate-200 dark:hover:bg-[#1d2f5e] cursor-pointer"
            >
              {autoScanEnabled ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Auto-Scan</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume Auto-Scan</span>
                </>
              )}
            </button>
          )}

          {previewImage && (
            <button
              type="button"
              onClick={resetCapture}
              disabled={isLoading}
              id="re-capture-btn"
              className="flex items-center justify-center gap-2 bg-slate-100 dark:bg-[#132042] text-slate-800 dark:text-slate-100 font-semibold text-xs px-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors hover:bg-slate-200 dark:hover:bg-[#1d2f5e] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retake / Reopen Camera</span>
            </button>
          )}
        </div>

        {!previewImage && (
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            id="drag-drop-zone"
            className={`w-full border border-dashed rounded-xl p-3.5 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
              dragActive
                ? 'border-[#5548d9] bg-[#f4f5ff] dark:bg-[#1d2f5e]/50 text-[#5548d9] dark:text-[#bebbfa]'
                : 'border-slate-300 dark:border-slate-700 hover:border-[#6e63eb] text-slate-600 dark:text-slate-400 hover:bg-[#f4f5ff]/60 dark:hover:bg-[#132042]/60'
            }`}
          >
            <Upload className="w-4 h-4 mb-1.5 text-[#5548d9] dark:text-[#bebbfa]" />
            <p className="text-xs font-medium">
              Drop a photo here, or <span className="text-[#5548d9] dark:text-[#bebbfa] font-semibold">browse files</span>
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
              Supports JPG, PNG, and WEBP
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
              id="hidden-file-input"
            />
          </div>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
