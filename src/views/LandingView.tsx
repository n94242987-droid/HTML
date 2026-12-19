import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  GraduationCap,
  Lock,
  QrCode,
  RefreshCw,
  Rocket,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { UserRole } from '../types';
import { useFaceMark } from '../store/FaceMarkContext';
import { generateSessionToken } from '../utils/biometrics';
import { BrandLogo } from '../components/BrandLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ThemeToggle } from '../components/ThemeToggle';
import { ThreeBackground } from '../components/ThreeBackground';

type SandboxTab = 'wifi' | 'qr' | 'liveness' | 'match';

const LIVENESS_PROMPTS = [
  'Blink twice naturally inside the frame',
  'Turn your head slightly left, then center',
  'Hold a clear smile for two seconds',
];

const ROLE_EXPERIENCES: Record<
  UserRole,
  {
    label: string;
    headline: string;
    summary: string;
    actions: string[];
    cta: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  student: {
    label: 'Student',
    headline: 'Fast, proxy-proof check-ins in under 5 seconds.',
    summary:
      'Enroll once with 5 guided camera angles, connect to college Wi-Fi, scan the rotating QR code, and confirm liveness directly in your browser.',
    actions: [
      'One-time 128-D face enrollment with explicit consent',
      'Live campus Wi-Fi verification before every scan',
      'Personal subject-wise attendance tracking and alerts',
    ],
    cta: 'Preview Student Dashboard',
    icon: GraduationCap,
  },
  teacher: {
    label: 'Teacher',
    headline: 'Live rotating QR sessions with full classroom control.',
    summary:
      'Launch a 45-second rotating QR code, watch verified check-ins arrive in real time, override individual statuses, and manage or delete your own classes and sessions.',
    actions: [
      'Auto-rotating QR token every 45 seconds',
      'Create, manage, and delete your classes and sessions',
      'Manual status override and campus Wi-Fi IP policy setup',
    ],
    cta: 'Preview Teacher Dashboard',
    icon: Users,
  },
  admin: {
    label: 'Admin',
    headline: 'Campus-wide oversight, approvals, and network policies.',
    summary:
      'Review pending student biometric enrollments, manage college Wi-Fi IP/CIDR allowlists, monitor attendance trends, and export full CSV audit reports.',
    actions: [
      'Approve or reject pending 128-D face enrollments',
      'Configure global college Wi-Fi IP allowlists',
      'Cross-department analytics and one-click CSV exports',
    ],
    cta: 'Preview Admin Dashboard',
    icon: ShieldCheck,
  },
};

const STEPS = [
  {
    index: '01',
    short: 'Enroll',
    title: 'Create Account & Enroll',
    description:
      'Register as a student, review consent, and capture 5 guided angles so your browser builds an averaged 128-dimension numeric descriptor.',
    detail: 'Only numeric descriptor vectors are saved — zero raw video or photos leave your device.',
    ctaLabel: 'Create an Account',
    target: 'register' as const,
  },
  {
    index: '02',
    short: 'Wi-Fi & QR',
    title: 'Connect to College Wi-Fi & Scan QR',
    description:
      'The server verifies your public IP against the campus Wi-Fi allowlist while teachers project a live 45-second rotating QR token.',
    detail: 'Screenshot sharing and remote proxy check-ins from outside campus are blocked automatically.',
    ctaLabel: 'Sign In to Try',
    target: 'login' as const,
  },
  {
    index: '03',
    short: 'Liveness',
    title: 'Pass Liveness & Face Match',
    description:
      'Complete a randomized blink, head-turn, or smile check while FaceMark compares your live descriptor distance against the 0.60 threshold.',
    detail: 'Three verification attempts per session protect both fairness and anti-spoofing security.',
    ctaLabel: 'Explore Login',
    target: 'login' as const,
  },
  {
    index: '04',
    short: 'Track',
    title: 'Instant Record & Analytics',
    description:
      "Verified attendance streams straight to the teacher's live feed, updates subject-wise percentages, and triggers below-75% warnings.",
    detail: 'Teachers can manually override statuses or delete classes and sessions when needed.',
    ctaLabel: 'Get Started Free',
    target: 'register' as const,
  },
];

export const LandingView: React.FC = () => {
  const { navigate, currentUser, loginAsRole, campusWifi, networkCheck, isCheckingNetwork, refreshNetworkStatus } =
    useFaceMark();

  const [sandboxTab, setSandboxTab] = useState<SandboxTab>('qr');
  const [demoToken, setDemoToken] = useState(() => generateSessionToken());
  const [qrCountdown, setQrCountdown] = useState(45);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [promptIdx, setPromptIdx] = useState(0);
  const [livenessState, setLivenessState] = useState<'idle' | 'checking' | 'passed'>('idle');
  const [distanceSlider, setDistanceSlider] = useState(0.28);

  const [activeRole, setActiveRole] = useState<UserRole>('student');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Live QR countdown inside hero interactive sandbox
  useEffect(() => {
    const id = window.setInterval(() => {
      setQrCountdown((prev) => {
        if (prev <= 1) {
          setDemoToken(generateSessionToken());
          return 45;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Draw real QR code when QR tab is visible
  useEffect(() => {
    if (sandboxTab !== 'qr' || !qrCanvasRef.current) return;
    QRCode.toCanvas(
      qrCanvasRef.current,
      JSON.stringify({ demo: true, token: demoToken, subject: 'CS-401' }),
      {
        width: 148,
        margin: 1,
        color: { dark: '#11131B', light: '#FFFFFF' },
      },
      () => {}
    );
  }, [sandboxTab, demoToken]);

  const handleRunLivenessDemo = () => {
    setLivenessState('checking');
    window.setTimeout(() => {
      setLivenessState('passed');
    }, 900);
  };

  const handleCyclePrompt = () => {
    setPromptIdx((prev) => (prev + 1) % LIVENESS_PROMPTS.length);
    setLivenessState('idle');
  };

  const handleSandboxPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 4, y: px * 4 });
  };

  const currentRoleData = ROLE_EXPERIENCES[activeRole];
  const RoleIcon = currentRoleData.icon;
  const activeStep = STEPS[activeStepIdx];
  const isMatchPass = distanceSlider < 0.6;
  const isWifiPass = networkCheck ? networkCheck.allowed : !campusWifi.enabled;

  return (
    <div className="min-h-screen relative bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface overflow-x-hidden">
      <ThreeBackground />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Top Bar Contract: Brand — Nav Links — 1 Primary CTA */}
        <header className="sticky top-0 z-30 backdrop-blur-xl bg-light-surface/80 dark:bg-dark-surface/75 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
            <BrandLogo onClick={() => navigate('landing')} />

            <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
              <a
                href="#home"
                className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap shrink-0"
              >
                Home
              </a>
              <a
                href="#features"
                className="text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap shrink-0"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </a>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate('register')}
                className="text-[14px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-secondary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register
              </button>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => navigate(currentUser ? 'dashboard' : 'register')}
                className="inline-flex items-center justify-center min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-md transition-transform duration-150 hover:scale-[1.02] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {currentUser ? 'Open Dashboard' : 'Get Started'}
              </button>
            </div>
          </div>
        </header>

        <main id="home" className="flex-1">
          {/* Hero Section with Interactive Verification Sandbox */}
          <section className="max-w-7xl mx-auto px-6 py-14 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center gap-6 animate-fade-in-up">
              <p className="text-[13px] font-semibold text-success tracking-wide">
                Privacy-First Biometrics · Campus Wi-Fi Verified · Local 128-D Vectors
              </p>

              <h1
                className="font-headline font-bold text-[40px] sm:text-[52px] lg:text-[60px] leading-[1.05] tracking-tight text-light-on-surface dark:text-dark-on-surface"
                style={{ textWrap: 'balance' }}
              >
                Scan. Verify. Present.
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl">
                Interactive face recognition attendance powered by rotating 45-second QR codes,
                liveness checks, and server-verified college Wi-Fi access.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => navigate(currentUser ? 'dashboard' : 'register')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[15px] shadow-xl transition-transform duration-150 hover:scale-[1.02] whitespace-nowrap cursor-pointer"
                >
                  <Rocket className="w-[18px] h-[18px]" />
                  <span>{currentUser ? 'Go to Dashboard' : 'Get Started'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-xl bg-light-surface-container-high/85 dark:bg-dark-surface-container-high/85 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-semibold text-[15px] transition-colors duration-150 hover:bg-light-surface-variant dark:hover:bg-dark-surface-bright whitespace-nowrap cursor-pointer"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <PWAInstallButton variant="hero" />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant pt-1">
                <span>Try the interactive verifier on the right</span>
                <span aria-hidden="true">·</span>
                <span>Zero raw photos stored</span>
              </div>
            </div>

            {/* Interactive Biometric Sandbox */}
            <div
              className="lg:col-span-6 flex animate-fade-in-up"
              onMouseMove={handleSandboxPointerMove}
              onMouseLeave={() => setTilt({ x: 0, y: 0 })}
              style={{ perspective: '1000px' }}
            >
              <div
                className="w-full p-6 rounded-3xl bg-light-surface-container-low/88 dark:bg-dark-surface-container/80 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-2xl flex flex-col justify-between gap-5 transition-transform duration-150 ease-out"
                style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
                    <span className="font-semibold text-[16px]">Try Live Verification Flow</span>
                  </div>
                  <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Interactive demo
                  </span>
                </div>

                {/* Sandbox Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high/70">
                  {(
                    [
                      { id: 'qr', label: '1. QR Code', icon: QrCode },
                      { id: 'wifi', label: '2. Wi-Fi', icon: Wifi },
                      { id: 'liveness', label: '3. Liveness', icon: Eye },
                      { id: 'match', label: '4. Match', icon: ScanFace },
                    ] as { id: SandboxTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = sandboxTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSandboxTab(tab.id)}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-secondary shadow-sm'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Sandbox Stage */}
                <div className="relative overflow-hidden flex-1 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 min-h-[260px] flex flex-col items-center justify-center gap-4 text-center">
                  {sandboxTab === 'qr' && (
                    <>
                      <div className="p-3 rounded-xl bg-white border border-light-outline-variant/60 shadow-inner">
                        <canvas ref={qrCanvasRef} aria-label="Interactive rotating demo QR code" />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {demoToken} · rotates in {qrCountdown}s
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setDemoToken(generateSessionToken());
                            setQrCountdown(45);
                          }}
                          className="inline-flex items-center gap-1.5 mt-1 min-h-[36px] px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[12px] font-semibold hover:opacity-90 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Rotate Token Now</span>
                        </button>
                      </div>
                    </>
                  )}

                  {sandboxTab === 'wifi' && (
                    <div className="flex flex-col items-center gap-3 max-w-sm">
                      <div
                        className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                          isWifiPass
                            ? 'bg-success/15 text-success'
                            : 'bg-light-error-container/80 dark:bg-dark-error-container/80 text-light-on-error-container dark:text-dark-on-error-container'
                        }`}
                      >
                        {isWifiPass ? <Wifi className="w-8 h-8" /> : <WifiOff className="w-8 h-8" />}
                      </div>
                      <h2 className="font-headline font-semibold text-[18px]">
                        {isWifiPass
                          ? 'Campus Network Verified'
                          : 'Outside Campus Wi-Fi Policy'}
                      </h2>
                      <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Server detected IP:{' '}
                        <span className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {networkCheck?.clientIp ?? 'checking...'}
                        </span>
                      </p>
                      <button
                        type="button"
                        disabled={isCheckingNetwork}
                        onClick={() => refreshNetworkStatus()}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isCheckingNetwork ? 'animate-spin' : ''}`} />
                        <span>{isCheckingNetwork ? 'Checking...' : 'Re-check My Network'}</span>
                      </button>
                    </div>
                  )}

                  {sandboxTab === 'liveness' && (
                    <div className="flex flex-col items-center gap-4 max-w-sm">
                      <div
                        className={`relative w-28 h-28 rounded-full border-2 flex items-center justify-center transition-colors ${
                          livenessState === 'passed'
                            ? 'border-success bg-success/10'
                            : 'border-dashed border-light-secondary dark:border-dark-secondary'
                        }`}
                      >
                        {livenessState === 'checking' && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-x-3 h-[2px] bg-gradient-to-r from-transparent via-dark-secondary to-transparent animate-scan-sweep"
                          />
                        )}
                        {livenessState === 'passed' ? (
                          <CheckCircle2 className="w-12 h-12 text-success" />
                        ) : (
                          <ScanFace className="w-12 h-12 text-light-primary dark:text-dark-secondary" strokeWidth={1.6} />
                        )}
                      </div>
                      <p className="text-[14px] font-medium">
                        {livenessState === 'passed'
                          ? 'Liveness verified — anti-spoof check passed.'
                          : livenessState === 'checking'
                            ? 'Checking facial motion...'
                            : LIVENESS_PROMPTS[promptIdx]}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleRunLivenessDemo}
                          disabled={livenessState === 'checking'}
                          className="min-h-[38px] px-4 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {livenessState === 'passed' ? 'Run Again' : 'Run Check'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCyclePrompt}
                          className="min-h-[38px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer"
                        >
                          Next Prompt
                        </button>
                      </div>
                    </div>
                  )}

                  {sandboxTab === 'match' && (
                    <div className="w-full max-w-sm flex flex-col gap-4">
                      <div className="flex items-center justify-center gap-2">
                        {isMatchPass ? (
                          <ShieldCheck className="w-6 h-6 text-success" />
                        ) : (
                          <ShieldAlert className="w-6 h-6 text-light-error dark:text-dark-error" />
                        )}
                        <span
                          className={`font-headline font-bold text-[20px] tabular-nums ${
                            isMatchPass ? 'text-success' : 'text-light-error dark:text-dark-error'
                          }`}
                        >
                          {isMatchPass ? 'Identity Matched' : 'Rejected — Distance High'}
                        </span>
                      </div>
                      <label className="flex flex-col gap-2 text-left">
                        <div className="flex items-center justify-between text-[13px]">
                          <span>Simulated Euclidean Distance</span>
                          <span className="font-mono font-bold tabular-nums">{distanceSlider.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={0.95}
                          step={0.01}
                          value={distanceSlider}
                          onChange={(e) => setDistanceSlider(Number(e.target.value))}
                          className="w-full accent-blue-600 dark:accent-cyan-400 cursor-pointer"
                        />
                        <div className="flex justify-between text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono">
                          <span>0.10 (Exact)</span>
                          <span>0.60 Threshold</span>
                          <span>0.95 (Mismatch)</span>
                        </div>
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>Click any stage above to test how FaceMark verifies presence</span>
                  <button
                    type="button"
                    onClick={() => navigate('register')}
                    className="font-semibold text-light-primary dark:text-dark-secondary hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Start Free
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Role Explorer */}
          <section className="max-w-7xl mx-auto px-6 py-12">
            <div className="p-7 sm:p-8 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-headline font-bold text-[26px] sm:text-[32px] tracking-tight">
                    Built for Every Campus Role
                  </h2>
                  <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Switch roles to preview each dashboard before signing in.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high/80">
                  {(['student', 'teacher', 'admin'] as UserRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setActiveRole(role)}
                      className={`min-h-[38px] px-4 rounded-lg text-[13px] font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        activeRole === role
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-secondary shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                <div className="lg:col-span-7 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5 text-light-primary dark:text-dark-secondary">
                    <RoleIcon className="w-5 h-5" />
                    <span className="font-semibold text-[14px]">{currentRoleData.label} Workspace</span>
                  </div>
                  <h3 className="font-headline font-bold text-[22px] sm:text-[26px]">
                    {currentRoleData.headline}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                    {currentRoleData.summary}
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-3">
                  <ul className="flex flex-col gap-2.5 text-[14px]">
                    {currentRoleData.actions.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => loginAsRole(activeRole)}
                    className="mt-2 self-start inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[14px] font-semibold shadow-md transition-transform duration-150 hover:scale-[1.02] cursor-pointer"
                  >
                    <span>{currentRoleData.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Asymmetric Bento Features */}
          <section id="features" className="max-w-7xl mx-auto px-6 py-12">
            <div className="flex flex-col gap-2 mb-8">
              <h2 className="font-headline font-bold text-[28px] sm:text-[36px] tracking-tight">
                Engineered for Integrity &amp; Speed
              </h2>
              <p className="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                Every verification layer blocks proxy check-ins while keeping classroom attendance fast.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
              <article className="md:col-span-4 p-7 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4 hover:border-light-primary/60 dark:hover:border-dark-secondary/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[22px]">
                    01. On-Device 128-D Face Recognition &amp; Liveness
                  </h3>
                  <ScanFace className="w-6 h-6 text-light-secondary dark:text-dark-secondary shrink-0" />
                </div>
                <p className="text-[15px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                  Browsers compute normalized facial descriptors locally and pair them with
                  randomized blink, head-turn, or smile prompts. Raw photos and video never leave
                  the student&apos;s device.
                </p>
              </article>

              <article className="md:col-span-2 p-7 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4 hover:border-light-primary/60 dark:hover:border-dark-secondary/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[19px]">
                    02. College Wi-Fi Lock
                  </h3>
                  <Wifi className="w-5 h-5 text-light-secondary dark:text-dark-secondary shrink-0" />
                </div>
                <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Server-side IP and CIDR allowlist checks ensure attendance is accepted only from
                  your campus Wi-Fi network.
                </p>
              </article>

              <article className="md:col-span-2 p-7 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4 hover:border-light-primary/60 dark:hover:border-dark-secondary/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[19px]">
                    03. Rotating 45s QR
                  </h3>
                  <QrCode className="w-5 h-5 text-light-secondary dark:text-dark-secondary shrink-0" />
                </div>
                <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Single-window tokens expire automatically to block screenshot sharing outside the
                  classroom.
                </p>
              </article>

              <article className="md:col-span-2 p-7 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4 hover:border-light-primary/60 dark:hover:border-dark-secondary/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[19px]">
                    04. Live Teacher Feed
                  </h3>
                  <Zap className="w-5 h-5 text-light-secondary dark:text-dark-secondary shrink-0" />
                </div>
                <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Verified check-ins appear instantly with timestamps, manual overrides, and class
                  or session management.
                </p>
              </article>

              <article className="md:col-span-2 p-7 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4 hover:border-light-primary/60 dark:hover:border-dark-secondary/60 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[19px]">
                    05. Analytics &amp; Privacy
                  </h3>
                  <BarChart3 className="w-5 h-5 text-light-secondary dark:text-dark-secondary shrink-0" />
                </div>
                <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Subject trends, below-75% alerts, CSV exports, explicit consent, and self-service
                  biometric deletion.
                </p>
              </article>
            </div>
          </section>

          {/* Interactive Stepper: How It Works */}
          <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-12">
            <div className="p-7 sm:p-8 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-xl flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-headline font-bold text-[28px] sm:text-[34px] tracking-tight">
                  How It Works
                </h2>
                <span className="font-mono text-[13px] text-light-secondary dark:text-dark-secondary tabular-nums">
                  Step {activeStep.index} of 04
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {STEPS.map((step, idx) => {
                  const selected = idx === activeStepIdx;
                  return (
                    <button
                      key={step.index}
                      type="button"
                      onClick={() => setActiveStepIdx(idx)}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high border-light-primary dark:border-dark-secondary shadow-sm'
                          : 'bg-light-surface-container/60 dark:bg-dark-surface-container-high/35 border-light-outline-variant/40 dark:border-dark-outline-variant/40 hover:border-light-outline-variant dark:hover:border-dark-outline-variant'
                      }`}
                    >
                      <span className="font-mono text-[12px] text-light-primary dark:text-dark-secondary">
                        {step.index}. {step.short}
                      </span>
                      <p className="font-headline font-semibold text-[15px] mt-1">{step.title}</p>
                    </button>
                  );
                })}
              </div>

              <div className="p-6 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container-high/55 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex flex-col gap-1.5 max-w-2xl">
                  <p className="text-[15px] leading-relaxed">{activeStep.description}</p>
                  <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeStep.detail}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(activeStep.target)}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{activeStep.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 py-6 mt-6">
          <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4">
            <span className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              FaceMark — Smart Face Recognition Attendance System
            </span>
            <span className="font-mono text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Scan. Verify. Present.
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
