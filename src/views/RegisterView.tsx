import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  User,
  Users,
} from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import { getInitials } from '../utils/biometrics';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { ThreeBackground } from '../components/ThreeBackground';

const ONBOARDING_STEPS: Record<'student' | 'teacher', string[]> = {
  student: [
    'Create your FaceMark profile',
    'Capture 5 guided face angles for approval',
    'Scan rotating QR codes on college Wi-Fi',
  ],
  teacher: [
    'Create your faculty account',
    'Add classes and set campus Wi-Fi IP rules',
    'Launch live 45-second rotating QR sessions',
  ],
};

function getPasswordStrength(password: string): { score: number; label: string; colorClass: string } {
  if (!password) return { score: 0, label: 'Enter password', colorClass: 'bg-light-outline-variant/40 dark:bg-dark-outline-variant/40' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-light-error dark:bg-dark-error' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-warning' };
  if (score === 3) return { score: 3, label: 'Good', colorClass: 'bg-light-secondary dark:bg-dark-secondary' };
  return { score: 4, label: 'Strong', colorClass: 'bg-success' };
}

export const RegisterView: React.FC = () => {
  const { register, loginWithGoogle, navigate } = useFaceMark();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const readinessCount = [
    name.trim().length >= 2,
    isEmailValid,
    password.length >= 8,
    passwordsMatch,
  ].filter(Boolean).length;

  const previewName = name.trim() || (role === 'teacher' ? 'Prof. Your Name' : 'Your Full Name');
  const previewEmail = email.trim() || (role === 'teacher' ? 'faculty@university.edu' : 'student@university.edu');
  const previewInitials = name.trim() ? getInitials(name.trim()).slice(0, 2) : role === 'teacher' ? 'PR' : 'FM';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your full name.');
      setShakeKey((k) => k + 1);
      return;
    }
    if (!isEmailValid) {
      setError('Please enter a valid email address.');
      setShakeKey((k) => k + 1);
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      setShakeKey((k) => k + 1);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      setShakeKey((k) => k + 1);
      return;
    }
    const res = register({ name, email, password, role });
    if (!res.ok) {
      setError(res.error ?? 'Registration failed.');
      setShakeKey((k) => k + 1);
    }
  };

  const handleGoogleSignUp = async () => {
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
              onClick={() => navigate('login')}
              className="hidden sm:inline-flex items-center min-h-[40px] px-4 rounded-xl text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Live Onboarding Card Preview */}
          <section className="hidden lg:flex lg:col-span-5 p-8 rounded-3xl bg-light-surface-container-low/80 dark:bg-dark-surface-container/70 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex-col justify-between gap-6 animate-fade-in-up">
            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-semibold text-light-secondary dark:text-dark-secondary">
                Live profile preview
              </p>
              <h1 className="font-headline font-bold text-[34px] leading-[1.1] tracking-tight">
                Ready in under a minute.
              </h1>
              <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your workspace adapts automatically based on the role you choose.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/40 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-headline font-bold text-[20px] flex items-center justify-center shrink-0">
                  {previewInitials}
                </div>
                <div className="min-w-0 flex flex-col">
                  <span className="font-headline font-semibold text-[18px] truncate">
                    {previewName}
                  </span>
                  <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {previewEmail}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[13px] pt-3 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Account Role
                </span>
                <span className="font-semibold capitalize text-light-primary dark:text-dark-secondary">
                  {role}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-[13px] font-semibold">Next steps for {role}s</span>
              <ul className="flex flex-col gap-2.5 text-[14px]">
                {ONBOARDING_STEPS[role].map((step, idx) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        idx === 0 && readinessCount === 4
                          ? 'bg-success text-white'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {idx === 0 && readinessCount === 4 ? '✓' : idx + 1}
                    </span>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {step}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Right Sign-Up Form */}
          <section className="lg:col-span-7 flex items-center justify-center">
            <div
              key={shakeKey}
              className={`w-full max-w-xl p-7 sm:p-8 rounded-3xl bg-light-surface-container-low/92 dark:bg-dark-surface-container/85 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-2xl flex flex-col gap-5 ${
                error ? 'animate-shake' : 'animate-fade-in-up'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline font-bold text-[30px] tracking-tight">
                    Create Account
                  </h2>
                  <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Join as a Student or Teacher. Admin accounts are pre-provisioned.
                  </p>
                </div>
                <span className="font-mono text-[12px] text-light-secondary dark:text-dark-secondary tabular-nums">
                  {readinessCount}/4 ready
                </span>
              </div>

              {/* Subtle Form Completion Progress */}
              <div className="w-full h-1.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                <div
                  className="h-full bg-light-primary dark:bg-dark-secondary transition-all duration-300"
                  style={{ width: `${(readinessCount / 4) * 100}%` }}
                />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignUp}
                disabled={googleLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 min-h-[44px] px-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-semibold text-[14px] hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer disabled:opacity-60"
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
                <span>{googleLoading ? 'Connecting...' : 'Sign up with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="flex-1 h-px bg-light-outline-variant/50 dark:bg-dark-outline-variant/50" />
                <span>or register locally</span>
                <span className="flex-1 h-px bg-light-outline-variant/50 dark:bg-dark-outline-variant/50" />
              </div>

              <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                {/* Interactive Role Selector Cards */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold">I am a...</span>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { id: 'student', title: 'Student', sub: 'Enroll & scan QR', icon: GraduationCap },
                        { id: 'teacher', title: 'Teacher', sub: 'Run live sessions', icon: Users },
                      ] as const
                    ).map((option) => {
                      const Icon = option.icon;
                      const selected = role === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setRole(option.id)}
                          className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-light-primary/10 dark:bg-dark-primary-container/20 border-light-primary dark:border-dark-secondary'
                              : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary/50 dark:hover:border-dark-secondary/50'
                          }`}
                        >
                          <Icon
                            className={`w-5 h-5 shrink-0 ${
                              selected
                                ? 'text-light-primary dark:text-dark-secondary'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          />
                          <div className="flex flex-col">
                            <span className="text-[14px] font-semibold">{option.title}</span>
                            <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {option.sub}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-semibold">Full Name</span>
                  <div className="relative flex items-center">
                    <User className="w-[18px] h-[18px] absolute left-4 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Aarav Sharma"
                      className="w-full min-h-[44px] pl-11 pr-10 py-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px] focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-secondary"
                    />
                    {name.trim().length >= 2 && (
                      <CheckCircle2
                        aria-hidden="true"
                        className="w-4 h-4 text-success absolute right-3.5 pointer-events-none"
                      />
                    )}
                  </div>
                </label>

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
                      placeholder="aarav.sharma@university.edu"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[14px] font-semibold">Password</span>
                    <div className="relative flex items-center">
                      <Lock className="w-[16px] h-[16px] absolute left-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Min. 8 chars"
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px] focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[14px] font-semibold">Confirm Password</span>
                    <div className="relative flex items-center">
                      <Lock className="w-[16px] h-[16px] absolute left-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Repeat password"
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px] focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((p) => !p)}
                        aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3 p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                </div>

                {/* Live Password Strength & Match Row */}
                <div className="flex flex-col gap-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-full transition-colors ${
                          strength.score >= idx
                            ? strength.colorClass
                            : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Strength: <strong className="text-light-on-surface dark:text-dark-on-surface">{strength.label}</strong>
                    </span>
                    {confirmPassword.length > 0 && (
                      <span className={passwordsMatch ? 'text-success font-medium' : 'text-light-error dark:text-dark-error font-medium'}>
                        {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
                      </span>
                    )}
                  </div>
                </div>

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
                  <span>Create {role === 'teacher' ? 'Teacher' : 'Student'} Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-2 text-[14px]">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Already registered?
                </span>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="font-semibold text-light-primary dark:text-dark-secondary hover:underline cursor-pointer"
                >
                  Sign in instead
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
