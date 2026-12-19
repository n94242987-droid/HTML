import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { UserRole } from '../types';
import { useFaceMark } from '../store/FaceMarkContext';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { ThreeBackground } from '../components/ThreeBackground';

const ROLE_DEMO_INFO: Record<
  UserRole,
  {
    label: string;
    email: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  student: {
    label: 'Student',
    email: 'student@facemark.edu',
    description: 'Enroll face angles, scan rotating QR codes on campus Wi-Fi, and track subject attendance.',
    icon: GraduationCap,
  },
  teacher: {
    label: 'Teacher',
    email: 'teacher@facemark.edu',
    description: 'Start live QR sessions, monitor real-time check-ins, and manage or delete classes and sessions.',
    icon: Users,
  },
  admin: {
    label: 'Admin',
    email: 'admin@facemark.edu',
    description: 'Approve face enrollments, configure campus Wi-Fi IP policies, and export full CSV reports.',
    icon: ShieldCheck,
  },
};

export const LoginView: React.FC = () => {
  const { login, loginWithGoogle, loginAsRole, campusWifi, networkCheck, navigate } = useFaceMark();
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [email, setEmail] = useState('student@facemark.edu');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isWifiAllowed = networkCheck ? networkCheck.allowed : !campusWifi.enabled;
  const activeRoleMeta = ROLE_DEMO_INFO[selectedRole];
  const ActiveRoleIcon = activeRoleMeta.icon;

  const handleSelectRoleTab = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(ROLE_DEMO_INFO[role].email);
    setPassword('password123');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = login(email, password);
    if (!result.ok) {
      setError(result.error ?? 'Sign in failed.');
      setShakeKey((prev) => prev + 1);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col overflow-x-hidden">
      <ThreeBackground />

      <div className="relative z-10 min-h-screen flex flex-col">
        <header className="w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <BrandLogo onClick={() => navigate('landing')} />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('register')}
              className="hidden sm:inline-flex items-center min-h-[40px] px-4 rounded-xl text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap cursor-pointer"
            >
              Create Account
            </button>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Interactive Role Preview Panel */}
          <section className="hidden lg:flex lg:col-span-6 p-8 rounded-3xl bg-light-surface-container-low/80 dark:bg-dark-surface-container/70 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex-col justify-between gap-6 animate-fade-in-up">
            <div className="flex flex-col gap-3">
              <p className="text-[13px] font-semibold text-light-secondary dark:text-dark-secondary">
                Choose a workspace to preview
              </p>
              <h1 className="font-headline font-bold text-[36px] leading-[1.1] tracking-tight">
                Sign in and step straight into class.
              </h1>
              <p className="text-[15px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Select any role below to auto-fill its demo credentials, or sign in with your Google
                account for cloud sync.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container-high/70">
                {(['student', 'teacher', 'admin'] as UserRole[]).map((role) => {
                  const Icon = ROLE_DEMO_INFO[role].icon;
                  const active = selectedRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleSelectRoleTab(role)}
                      className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-secondary shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{ROLE_DEMO_INFO[role].label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-5 rounded-2xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-lowest/75 border border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ActiveRoleIcon className="w-5 h-5 text-light-primary dark:text-dark-secondary" />
                    <span className="font-headline font-semibold text-[18px]">
                      {activeRoleMeta.label} Account
                    </span>
                  </div>
                  <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {activeRoleMeta.email}
                  </span>
                </div>
                <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                  {activeRoleMeta.description}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => loginAsRole(selectedRole)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[13px] font-semibold cursor-pointer"
                  >
                    <span>Launch {activeRoleMeta.label} Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30 text-[13px]">
              <div className="flex items-center gap-2">
                {isWifiAllowed ? (
                  <Wifi className="w-4 h-4 text-success" />
                ) : (
                  <WifiOff className="w-4 h-4 text-warning" />
                )}
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isWifiAllowed
                    ? `Network ready (${campusWifi.networkName})`
                    : `Campus Wi-Fi required for student scans`}
                </span>
              </div>
              <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {networkCheck?.clientIp ?? ''}
              </span>
            </div>
          </section>

          {/* Right Sign-In Form Card */}
          <section className="lg:col-span-6 flex items-center justify-center">
            <div
              key={shakeKey}
              className={`w-full max-w-md p-8 rounded-3xl bg-light-surface-container-low/92 dark:bg-dark-surface-container/85 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-2xl flex flex-col gap-5 ${
                error ? 'animate-shake' : 'animate-fade-in-up'
              }`}
            >
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline font-bold text-[30px] tracking-tight">Welcome Back</h2>
                <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sign in to access your FaceMark dashboard.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 min-h-[46px] px-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-semibold text-[14px] hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="flex-1 h-px bg-light-outline-variant/50 dark:bg-dark-outline-variant/50" />
                <span>or use demo credentials</span>
                <span className="flex-1 h-px bg-light-outline-variant/50 dark:bg-dark-outline-variant/50" />
              </div>

              <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold">Email</span>
                  <div className="relative flex items-center">
                    <Mail className="w-[18px] h-[18px] absolute left-4 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="student@facemark.edu"
                      className="w-full min-h-[44px] pl-11 pr-10 py-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px] focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-secondary"
                    />
                    {isEmailValid && (
                      <CheckCircle2
                        aria-hidden="true"
                        className="w-4 h-4 text-success absolute right-3.5 pointer-events-none"
                      />
                    )}
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold">Password</span>
                  <div className="relative flex items-center">
                    <Lock className="w-[18px] h-[18px] absolute left-4 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      onKeyUp={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] pl-11 pr-11 py-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px] focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-secondary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <span className="text-[12px] text-warning font-medium">Caps Lock is on</span>
                  )}
                </label>

                {error && (
                  <p
                    role="alert"
                    className="text-[13px] font-medium text-light-error dark:text-dark-error bg-light-error-container/40 dark:bg-dark-error-container/30 px-3.5 py-2.5 rounded-xl"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[15px] shadow-lg transition-transform duration-150 hover:scale-[1.01] cursor-pointer"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Compact Role Quick Preview (always available on mobile too) */}
              <div className="flex flex-col gap-2 pt-1 lg:hidden">
                <span className="text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Instant role preview
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['student', 'teacher', 'admin'] as UserRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => loginAsRole(role)}
                      className="min-h-[40px] px-3 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[13px] font-semibold capitalize hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer"
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-2 text-[14px]">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  New to FaceMark?
                </span>
                <button
                  type="button"
                  onClick={() => navigate('register')}
                  className="font-semibold text-light-primary dark:text-dark-secondary hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
