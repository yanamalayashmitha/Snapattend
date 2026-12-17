import React, { useState, useEffect } from 'react';
import { Camera } from 'lucide-react';
import { CameraSettingsModal } from './CameraSettingsModal';

export const CameraSettingsButton: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');

  useEffect(() => {
    const checkStatus = async () => {
      try {
        if (navigator.permissions && navigator.permissions.query) {
          const perm = await navigator.permissions.query({ name: 'camera' as PermissionName });
          setPermissionStatus(perm.state as 'granted' | 'denied' | 'prompt');
          perm.onchange = () => {
            setPermissionStatus(perm.state as 'granted' | 'denied' | 'prompt');
          };
        }
      } catch {
        // Browser does not support camera permission query
      }
    };

    checkStatus();

    const handleOpenModal = () => setIsOpen(true);
    const handlePermissionGranted = () => setPermissionStatus('granted');

    window.addEventListener('open-camera-settings', handleOpenModal);
    window.addEventListener('camera-permission-granted', handlePermissionGranted);

    return () => {
      window.removeEventListener('open-camera-settings', handleOpenModal);
      window.removeEventListener('camera-permission-granted', handlePermissionGranted);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        id="camera-settings-btn"
        title="Camera & Permission Settings"
        aria-label="Camera & Permission Settings"
        className="relative h-9 w-9 rounded-xl bg-white dark:bg-[#132042] border border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-[#f4f5ff] dark:hover:bg-[#1d2f5e] transition-all duration-200 flex items-center justify-center cursor-pointer"
      >
        <Camera className="w-4 h-4" />
        <span
          className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#0b142b] ${
            permissionStatus === 'granted'
              ? 'bg-emerald-500'
              : permissionStatus === 'denied'
              ? 'bg-rose-500'
              : 'bg-amber-400'
          }`}
        />
      </button>

      <CameraSettingsModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
};
