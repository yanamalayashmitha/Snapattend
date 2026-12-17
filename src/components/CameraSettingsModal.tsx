import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  VideoOff,
  Shield,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Lock,
} from 'lucide-react';

interface CameraSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CameraSettingsModal: React.FC<CameraSettingsModalProps> = ({ isOpen, onClose }) => {
  const [permissionState, setPermissionState] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    return localStorage.getItem('preferred_camera_device_id') || '';
  });
  const [isRequesting, setIsRequesting] = useState(false);
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const [testActive, setTestActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const videoPreviewRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isOpen) {
      checkPermissionAndDevices();
    } else {
      stopTestStream();
    }
  }, [isOpen]);

  useEffect(() => {
    if (testActive && testStream && videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = testStream;
      videoPreviewRef.current.play().catch(() => {});
    }
  }, [testActive, testStream]);

  const checkPermissionAndDevices = async () => {
    setErrorMessage(null);
    try {
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const perm = await navigator.permissions.query({ name: 'camera' as PermissionName });
          setPermissionState(perm.state as 'granted' | 'denied' | 'prompt');
          perm.onchange = () => {
            setPermissionState(perm.state as 'granted' | 'denied' | 'prompt');
          };
        } catch {
          setPermissionState('unknown');
        }
      }

      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoDevs = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoDevs);
        if (selectedDeviceId && !videoDevs.some((d) => d.deviceId === selectedDeviceId)) {
          localStorage.removeItem('preferred_camera_device_id');
          setSelectedDeviceId(videoDevs[0]?.deviceId || '');
        } else if (videoDevs.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(videoDevs[0].deviceId);
        }
      }
    } catch (err) {
      console.warn('Error checking camera devices/permissions:', err);
    }
  };

  const stopTestStream = () => {
    if (testStream) {
      testStream.getTracks().forEach((t) => t.stop());
      setTestStream(null);
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setTestActive(false);
  };

  const getStreamWithFallback = async (deviceId?: string): Promise<MediaStream> => {
    const attempts: MediaStreamConstraints[] = [];
    if (deviceId) {
      attempts.push({ video: { deviceId: { exact: deviceId } }, audio: false });
    }
    attempts.push({ video: { facingMode: 'user' }, audio: false });
    attempts.push({ video: true, audio: false });

    let lastError: any = null;
    for (let i = 0; i < attempts.length; i++) {
      try {
        return await navigator.mediaDevices.getUserMedia(attempts[i]);
      } catch (err: any) {
        lastError = err;
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          break;
        }
        if (deviceId && i === 0) {
          localStorage.removeItem('preferred_camera_device_id');
          setSelectedDeviceId('');
        }
      }
    }
    throw lastError;
  };

  const requestCameraPermission = async () => {
    setIsRequesting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    stopTestStream();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('Camera API is unavailable in this browser or requires HTTPS/localhost.');
      setIsRequesting(false);
      return;
    }

    try {
      const stream = await getStreamWithFallback(selectedDeviceId || undefined);
      setTestStream(stream);
      setTestActive(true);
      setPermissionState('granted');
      setSuccessMessage('Camera access granted. Video hardware is ready for biometric scanning.');

      const activeId = stream.getVideoTracks()[0]?.getSettings?.()?.deviceId || '';
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevs = allDevices.filter((d) => d.kind === 'videoinput');
      setDevices(videoDevs);

      const resolvedId = activeId || selectedDeviceId || videoDevs[0]?.deviceId || '';
      if (resolvedId) {
        setSelectedDeviceId(resolvedId);
        localStorage.setItem('preferred_camera_device_id', resolvedId);
        window.dispatchEvent(new CustomEvent('camera-device-changed', { detail: { deviceId: resolvedId } }));
      }
      window.dispatchEvent(new CustomEvent('camera-permission-granted'));
    } catch (err: any) {
      console.warn('User rejected or camera failed:', err);
      const errName = err?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
        setPermissionState('denied');
        setErrorMessage('Camera access was denied. Follow the browser instructions below to re-enable access.');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMessage('No camera hardware was detected on this device. Please connect a webcam.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setErrorMessage('Your camera is currently in use by another application. Please close other apps using the webcam.');
      } else {
        setErrorMessage(err?.message || 'Unable to access camera.');
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDeviceChange = async (newDeviceId: string) => {
    setSelectedDeviceId(newDeviceId);
    if (newDeviceId) {
      localStorage.setItem('preferred_camera_device_id', newDeviceId);
      window.dispatchEvent(new CustomEvent('camera-device-changed', { detail: { deviceId: newDeviceId } }));
    }

    if (testActive) {
      stopTestStream();
      try {
        const stream = await getStreamWithFallback(newDeviceId || undefined);
        setTestStream(stream);
        setTestActive(true);
      } catch (e) {
        console.warn(e);
      }
    }
  };

  const handleClose = () => {
    const hadGranted = permissionState === 'granted' || testActive;
    stopTestStream();
    onClose();
    if (hadGranted) {
      window.dispatchEvent(new CustomEvent('camera-permission-granted'));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060b18]/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#0e1730] border border-slate-200 dark:border-slate-700/70 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0b142b] dark:bg-[#1d2f5e] text-[#bebbfa] flex items-center justify-center shadow-sm">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Camera & Permission Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage webcam permissions and video input devices
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            id="close-camera-settings-btn"
            aria-label="Close camera settings"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Permission Status */}
          <div className="p-4 rounded-xl bg-[#f4f5ff] dark:bg-[#132042] border border-[#d9d8fd]/80 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {permissionState === 'granted' ? (
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                ) : permissionState === 'denied' ? (
                  <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Camera Permission Status
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {permissionState === 'granted'
                      ? 'Camera access is granted and ready'
                      : permissionState === 'denied'
                      ? 'Permission was blocked in browser'
                      : 'Permission prompt required'}
                  </p>
                </div>
              </div>

              <span
                className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg capitalize ${
                  permissionState === 'granted'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : permissionState === 'denied'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                }`}
              >
                {permissionState}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#d9d8fd]/60 dark:border-slate-700/60">
              <button
                type="button"
                onClick={requestCameraPermission}
                disabled={isRequesting}
                id="request-camera-permission-btn"
                className="flex-1 min-w-[200px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b142b] hover:bg-[#132042] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isRequesting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Requesting Access...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5" />
                    <span>Test / Request Camera Permission</span>
                  </>
                )}
              </button>

              {testActive && (
                <button
                  type="button"
                  onClick={stopTestStream}
                  id="stop-test-camera-btn"
                  className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <VideoOff className="w-3.5 h-3.5" />
                  <span>Stop Preview</span>
                </button>
              )}
            </div>
          </div>

          {successMessage && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {testActive && (
            <div className="relative rounded-xl overflow-hidden bg-[#060b18] border border-slate-800 aspect-video flex items-center justify-center">
              <video
                ref={videoPreviewRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0b142b]/80 backdrop-blur-xs text-[11px] font-medium text-emerald-300 border border-white/10">
                <span>Live Preview</span>
              </div>
            </div>
          )}

          {devices.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="modal-camera-device-select"
                className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <span>Select Camera Device</span>
                <span className="text-[11px] font-normal text-slate-400 tabular-nums">
                  {devices.length} detected
                </span>
              </label>
              <select
                value={selectedDeviceId}
                onChange={(e) => handleDeviceChange(e.target.value)}
                id="modal-camera-device-select"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
              >
                {devices.map((device, index) => (
                  <option key={device.deviceId || index} value={device.deviceId}>
                    {device.label || `Camera ${index + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#132042]/70 border border-slate-200/80 dark:border-slate-700/60 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <Lock className="w-3.5 h-3.5 text-[#5548d9] dark:text-[#bebbfa]" />
              <span>Re-enabling Camera Access</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>Open your browser site permissions menu in the address bar.</li>
              <li>Switch the Camera permission to Allow and close the menu.</li>
              <li>Click Test / Request Camera Permission above to verify the feed.</li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            id="done-camera-settings-btn"
            className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
