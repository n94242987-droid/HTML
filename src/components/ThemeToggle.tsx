import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useFaceMark();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      className="inline-flex items-center justify-center w-[42px] h-[42px] rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high/80 border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-variant dark:hover:bg-dark-surface-bright shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-secondary cursor-pointer"
    >
      {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
    </button>
  );
};
