import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'hero' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const baseClass =
    variant === 'sidebar'
      ? 'w-full flex items-center gap-3 min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer'
      : 'inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-semibold text-[14px] hover:border-light-primary dark:hover:border-dark-secondary transition-colors whitespace-nowrap cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="w-[17px] h-[17px] shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowGuide(true)} className={baseClass}>
          <Download className="w-[17px] h-[17px] shrink-0" />
          <span>Install on iOS</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-headline font-semibold text-[19px]">
                  Install FaceMark on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="flex flex-col gap-2.5 text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-light-primary dark:text-dark-secondary shrink-0 mt-0.5" />
                  <span>
                    Tap the <strong>Share</strong> button in your Safari toolbar.
                  </span>
                </li>
                <li>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong>Add</strong> to launch FaceMark as a standalone app.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[14px] font-semibold cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
