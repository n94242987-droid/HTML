import React from 'react';
import { ScanFace } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', onClick }) => {
  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  const iconSize = size === 'sm' ? 'w-[18px] h-[18px]' : 'w-[21px] h-[21px]';

  const content = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`${boxSize} rounded-xl bg-light-primary dark:bg-dark-primary-container flex items-center justify-center text-light-on-primary dark:text-dark-on-primary-container shadow-md`}
      >
        <ScanFace className={iconSize} strokeWidth={2} />
      </span>
      <span className="font-headline font-bold text-[19px] tracking-tight text-light-on-surface dark:text-dark-on-surface">
        FaceMark
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-secondary rounded-xl cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return content;
};
