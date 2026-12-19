import React, { useState } from 'react';
import {
  BarChart3,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ScanFace,
  School,
  User,
  X,
} from 'lucide-react';
import { AppRoute } from '../types';
import { useFaceMark } from '../store/FaceMarkContext';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';

interface DashboardShellProps {
  title: string;
  subtitle: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  title,
  subtitle,
  headerAction,
  children,
}) => {
  const { currentUser, route, navigate, logout } = useFaceMark();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!currentUser) return null;

  const navItems: NavItem[] =
    currentUser.role === 'student'
      ? [
          { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { route: 'scan', label: 'Scan Attendance', icon: QrCode },
          { route: 'enroll', label: 'Face Enrollment', icon: ScanFace },
          { route: 'history', label: 'History', icon: History },
          { route: 'analytics', label: 'Analytics', icon: BarChart3 },
          { route: 'profile', label: 'Profile', icon: User },
        ]
      : [
          { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { route: 'sessions', label: 'Sessions / Classes', icon: currentUser.role === 'admin' ? School : QrCode },
          { route: 'history', label: 'History', icon: History },
          { route: 'analytics', label: 'Analytics', icon: BarChart3 },
          { route: 'profile', label: 'Profile', icon: User },
        ];

  const roleLabel =
    currentUser.role === 'admin' ? 'Admin' : currentUser.role === 'teacher' ? 'Teacher' : 'Student';

  const handleNav = (target: AppRoute) => {
    navigate(target);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Mobile Header Bar */}
      <div className="lg:hidden flex items-center justify-between gap-4 px-5 py-3.5 bg-light-surface-container-low/95 dark:bg-dark-surface-container/95 backdrop-blur-xl border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 sticky top-0 z-30">
        <BrandLogo size="sm" onClick={() => handleNav('dashboard')} />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center w-[42px] h-[42px] rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-screen w-[264px] shrink-0 bg-light-surface-container-low/95 dark:bg-dark-surface-container/90 backdrop-blur-xl border-r border-light-outline-variant/50 dark:border-dark-outline-variant/50 p-4 flex flex-col justify-between gap-6 transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <BrandLogo size="sm" onClick={() => handleNav('dashboard')} />
            <span className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              {roleLabel}
            </span>
          </div>

          <nav aria-label="Dashboard Navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`flex items-center gap-3 min-h-[44px] px-3.5 rounded-xl text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-light-primary/15 dark:bg-dark-secondary/15 text-light-primary dark:text-dark-secondary font-headline font-bold text-[13px] flex items-center justify-center shrink-0">
              {currentUser.avatarInitials}
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold truncate">{currentUser.name}</div>
              <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentUser.email}
              </div>
            </div>
          </button>

          <PWAInstallButton variant="sidebar" />

          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-3 min-h-[42px] px-3.5 rounded-xl text-[14px] font-semibold text-light-error dark:text-dark-error hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/25 transition-colors cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="px-6 py-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-wrap items-center justify-between gap-4 bg-light-surface/80 dark:bg-dark-surface/80 backdrop-blur-md">
          <div className="flex flex-col min-w-0">
            <h1 className="font-headline font-bold text-[22px] sm:text-[24px] tracking-tight truncate">
              {title}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {subtitle}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden lg:block">
              <ThemeToggle />
            </div>
            {headerAction}
          </div>
        </header>

        <main className="flex-1 p-6 flex flex-col gap-6 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
