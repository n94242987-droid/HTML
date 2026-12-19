import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AppRoute,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  CampusWifiConfig,
  FaceEnrollment,
  NetworkCheckResult,
  SubjectClass,
  ToastMessage,
  User,
  UserRole,
} from '../types';
import {
  SEED_CLASSES,
  SEED_ENROLLMENTS,
  SEED_RECORDS,
  SEED_SESSIONS,
  SEED_USERS,
} from '../data/seed';
import { generateSessionToken, getInitials } from '../utils/biometrics';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';

const STORAGE_KEY = 'facemark_app_state_v1';

const DEFAULT_CAMPUS_WIFI: CampusWifiConfig = {
  enabled: true,
  networkName: 'College Campus Wi-Fi',
  allowedCidrs: [],
  updatedBy: 'System',
};

interface PersistedState {
  users: User[];
  classes: SubjectClass[];
  enrollments: FaceEnrollment[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  campusWifi: CampusWifiConfig;
  currentUserId: string | null;
  theme: 'dark' | 'light';
}

interface FaceMarkContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  authReady: boolean;
  isCloudConnected: boolean;
  users: User[];
  classes: SubjectClass[];
  enrollments: FaceEnrollment[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  currentUser: User | null;
  activeSession: AttendanceSession | null;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  loginWithGoogle: () => Promise<void>;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  loginAsRole: (role: UserRole) => void;
  register: (payload: { name: string; email: string; password: string; role: 'student' | 'teacher' }) => {
    ok: boolean;
    error?: string;
  };
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'department' | 'className'>>) => Promise<void>;
  submitFaceEnrollment: (descriptor: number[], vectorCount: number) => Promise<void>;
  deleteFaceData: () => Promise<void>;
  reviewEnrollment: (userId: string, decision: 'approved' | 'rejected') => Promise<void>;
  startSession: (classId: string) => Promise<AttendanceSession>;
  endSession: (sessionId: number) => Promise<void>;
  deleteSession: (sessionId: number) => Promise<void>;
  rotateSessionToken: (sessionId: number) => string;
  recordAttendance: (payload: {
    sessionId: number;
    matchScore: number;
    livenessPassed: boolean;
  }) => Promise<{ ok: boolean; record?: AttendanceRecord; error?: string }>;
  overrideAttendanceStatus: (recordId: string, status: AttendanceStatus) => Promise<void>;
  createClass: (payload: { code: string; name: string; section: string; department: string; totalStudents: number }) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  campusWifi: CampusWifiConfig;
  networkCheck: NetworkCheckResult | null;
  isCheckingNetwork: boolean;
  refreshNetworkStatus: (overrideConfig?: CampusWifiConfig) => Promise<NetworkCheckResult>;
  updateCampusWifiConfig: (next: Omit<CampusWifiConfig, 'updatedBy'>) => Promise<void>;
  seedCloudStarterData: () => Promise<void>;
  resetDemoData: () => void;
}

const FaceMarkContext = createContext<FaceMarkContextValue | null>(null);

function formatNow() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const fullTime = `${timePart}:${pad(now.getSeconds())}`;
  return { dateLabel: `${datePart} ${timePart}`, timestamp: fullTime };
}

function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'id';
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.users && parsed.classes && parsed.sessions && parsed.records && parsed.enrollments) {
        return {
          users: parsed.users,
          classes: parsed.classes,
          enrollments: parsed.enrollments,
          sessions: parsed.sessions.map((s) =>
            s.status === 'active' ? { ...s, tokenExpiresAt: Date.now() + 45_000 } : s
          ),
          records: parsed.records,
          campusWifi:
            parsed.campusWifi && typeof parsed.campusWifi.enabled === 'boolean'
              ? {
                  enabled: parsed.campusWifi.enabled,
                  networkName: String(parsed.campusWifi.networkName || DEFAULT_CAMPUS_WIFI.networkName).slice(0, 80),
                  allowedCidrs: Array.isArray(parsed.campusWifi.allowedCidrs)
                    ? parsed.campusWifi.allowedCidrs.filter((x): x is string => typeof x === 'string').slice(0, 50)
                    : [],
                  updatedBy: String(parsed.campusWifi.updatedBy || 'System').slice(0, 120),
                }
              : DEFAULT_CAMPUS_WIFI,
          currentUserId: parsed.currentUserId ?? null,
          theme: parsed.theme === 'light' ? 'light' : 'dark',
        };
      }
    }
  } catch {
    // ignore malformed localStorage
  }
  return {
    users: SEED_USERS,
    classes: SEED_CLASSES,
    enrollments: SEED_ENROLLMENTS,
    sessions: SEED_SESSIONS,
    records: SEED_RECORDS,
    campusWifi: DEFAULT_CAMPUS_WIFI,
    currentUserId: null,
    theme: 'dark',
  };
}

export const FaceMarkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [route, setRoute] = useState<AppRoute>(() => {
    const hash = window.location.hash.replace('#', '') as AppRoute;
    const validRoutes: AppRoute[] = [
      'landing',
      'login',
      'register',
      'dashboard',
      'enroll',
      'scan',
      'sessions',
      'history',
      'analytics',
      'profile',
    ];
    if (validRoutes.includes(hash)) return hash;
    return state.currentUserId ? 'dashboard' : 'landing';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [networkCheck, setNetworkCheck] = useState<NetworkCheckResult | null>(null);
  const [isCheckingNetwork, setIsCheckingNetwork] = useState(false);

  const isCloudConnected = Boolean(firebaseUser && firebaseUser.emailVerified);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.location.hash = next === 'landing' ? '' : next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Validate Firestore connectivity at startup
  useEffect(() => {
    testConnection();
  }, []);

  // Persist local cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const html = document.documentElement;
    if (state.theme === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
  }, [state.theme]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const uid = sanitizeId(fbUser.uid);
        const userRef = doc(db, 'users', uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            const cloudUser: User = {
              id: uid,
              name: String(data.name || fbUser.displayName || 'FaceMark User'),
              email: String(data.email || fbUser.email || ''),
              password: '',
              role: (data.role as UserRole) || 'student',
              department: String(data.department || 'Computer Science & Engineering'),
              className: String(data.className || 'B.Tech CSE — Sec A'),
              enrollmentStatus: (data.enrollmentStatus as User['enrollmentStatus']) || 'not_enrolled',
              avatarInitials: String(data.avatarInitials || getInitials(fbUser.displayName || 'FM')),
              isFirebaseUser: true,
            };
            setState((prev) => ({
              ...prev,
              users: [cloudUser, ...prev.users.filter((u) => u.id !== uid)],
              currentUserId: uid,
            }));
          } else if (fbUser.emailVerified && fbUser.email) {
            const isBootAdmin = fbUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
            const role: UserRole = isBootAdmin ? 'admin' : 'student';
            const profileName = clampStr(fbUser.displayName || fbUser.email.split('@')[0], 120);
            const initials = getInitials(profileName).slice(0, 4);
            const payload = {
              userId: uid,
              name: profileName,
              email: clampStr(fbUser.email, 200),
              role,
              department: 'Computer Science & Engineering',
              className: isBootAdmin ? 'Administration' : 'B.Tech CSE — Sec A',
              enrollmentStatus: 'not_enrolled' as const,
              avatarInitials: initials,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, payload);
            const newUser: User = {
              id: uid,
              name: payload.name,
              email: payload.email,
              password: '',
              role,
              department: payload.department,
              className: payload.className,
              enrollmentStatus: 'not_enrolled',
              avatarInitials: initials,
              isFirebaseUser: true,
            };
            setState((prev) => ({
              ...prev,
              users: [newUser, ...prev.users.filter((u) => u.id !== uid)],
              currentUserId: uid,
            }));
          }
        } catch (error) {
          console.error('Failed to sync user profile:', error);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  // One-time fetch + bounded live sync when authenticated via Firebase
  const fbUid = firebaseUser?.uid ?? null;
  const currentUserRole = currentUser?.role ?? 'student';

  useEffect(() => {
    if (!authReady || !fbUid || !firebaseUser?.emailVerified) return undefined;

    const cleanUid = sanitizeId(fbUid);

    // One-time fetch for classes
    const loadClasses = async () => {
      try {
        const classesQuery = query(
          collection(db, 'classes'),
          where('status', '==', 'active'),
          limit(50)
        );
        const snap = await getDocs(classesQuery);
        if (!snap.empty) {
          const loaded: SubjectClass[] = snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              code: String(x.code),
              name: String(x.name),
              section: String(x.section),
              department: String(x.department),
              teacherId: String(x.teacherId),
              teacherName: String(x.teacherName),
              totalStudents: Number(x.totalStudents),
              sessionsHeld: Number(x.sessionsHeld),
              studentAttendanceRate: Number(x.studentAttendanceRate),
              overallAttendanceRate: Number(x.overallAttendanceRate),
            };
          });
          setState((prev) => ({
            ...prev,
            classes: [
              ...loaded,
              ...prev.classes.filter((c) => !loaded.some((lc) => lc.id === c.id)),
            ],
          }));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'classes');
      }
    };
    loadClasses();

    // Live sync for active/ended sessions
    const sessionsQuery = query(
      collection(db, 'sessions'),
      where('status', 'in', ['active', 'ended']),
      limit(25)
    );
    const unsubSessions = onSnapshot(
      sessionsQuery,
      (snap) => {
        if (snap.empty) return;
        const cloudSessions: AttendanceSession[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: Number(x.sessionId),
            docId: d.id,
            classId: String(x.classId),
            subjectCode: String(x.subjectCode),
            subjectName: String(x.subjectName),
            section: String(x.section),
            teacherId: String(x.teacherId),
            teacherName: String(x.teacherName),
            status: x.status === 'active' ? 'active' : 'ended',
            startedAt: String(x.startedAt),
            endedAt: x.endedAt ? String(x.endedAt) : undefined,
            currentToken: String(x.currentToken),
            tokenExpiresAt: Number(x.tokenExpiresAt),
            totalEnrolled: Number(x.totalEnrolled),
          };
        });
        setState((prev) => ({
          ...prev,
          sessions: [
            ...cloudSessions,
            ...prev.sessions.filter((s) => !cloudSessions.some((cs) => cs.docId === s.docId || cs.id === s.id)),
          ],
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sessions')
    );

    // Live sync for scoped attendance records
    const recordsQuery =
      currentUserRole === 'admin'
        ? query(collection(db, 'attendanceRecords'), limit(50))
        : currentUserRole === 'teacher'
          ? query(collection(db, 'attendanceRecords'), where('teacherId', '==', cleanUid), limit(50))
          : query(collection(db, 'attendanceRecords'), where('studentId', '==', cleanUid), limit(50));

    const unsubRecords = onSnapshot(
      recordsQuery,
      (snap) => {
        if (snap.empty) return;
        const cloudRecords: AttendanceRecord[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            sessionDocId: String(x.sessionDocId),
            sessionId: Number(x.sessionId),
            classId: String(x.classId),
            subjectCode: String(x.subjectCode),
            subjectName: String(x.subjectName),
            section: String(x.section),
            studentId: String(x.studentId),
            studentName: String(x.studentName),
            teacherId: String(x.teacherId),
            timestamp: String(x.timestamp),
            dateLabel: String(x.dateLabel),
            status: (x.status as AttendanceStatus) || 'Present',
            method: (x.method as AttendanceRecord['method']) || 'QR + Face',
            matchScore: typeof x.matchScore === 'number' ? x.matchScore : null,
            livenessPassed: Boolean(x.livenessPassed),
          };
        });
        setState((prev) => ({
          ...prev,
          records: [
            ...cloudRecords,
            ...prev.records.filter((r) => !cloudRecords.some((cr) => cr.id === r.id)),
          ],
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'attendanceRecords')
    );

    // Live sync for enrollments (scoped: own doc for non-admin, all for admin)
    const enrollQuery =
      currentUserRole === 'admin'
        ? query(collection(db, 'enrollments'), limit(50))
        : query(collection(db, 'enrollments'), where('userId', '==', cleanUid), limit(10));

    const unsubEnrollments = onSnapshot(
      enrollQuery,
      (snap) => {
        if (snap.empty) return;
        const cloudEnrollments: FaceEnrollment[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            userId: String(x.userId),
            userName: String(x.userName),
            className: String(x.className),
            status: (x.status as FaceEnrollment['status']) || 'pending',
            consentGiven: Boolean(x.consentGiven),
            consentTimestamp: String(x.consentTimestamp),
            vectorCount: Number(x.vectorCount),
            dimensions: Number(x.dimensions),
            descriptor: Array.isArray(x.descriptor) ? (x.descriptor as number[]) : [],
            submittedAt: String(x.submittedAt),
            reviewedAt: x.reviewedAt ? String(x.reviewedAt) : undefined,
            reviewedBy: x.reviewedBy ? String(x.reviewedBy) : undefined,
          };
        });
        setState((prev) => ({
          ...prev,
          enrollments: [
            ...cloudEnrollments,
            ...prev.enrollments.filter((e) => !cloudEnrollments.some((ce) => ce.userId === e.userId)),
          ],
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
    );

    // Live sync for campus Wi-Fi network policy
    const unsubWifi = onSnapshot(
      doc(db, 'settings', 'campusWifi'),
      (snap) => {
        if (!snap.exists()) return;
        const x = snap.data();
        const nextWifi: CampusWifiConfig = {
          enabled: Boolean(x.enabled),
          networkName: String(x.networkName || DEFAULT_CAMPUS_WIFI.networkName).slice(0, 80),
          allowedCidrs: Array.isArray(x.allowedCidrs)
            ? x.allowedCidrs.filter((v): v is string => typeof v === 'string').slice(0, 50)
            : [],
          updatedBy: String(x.updatedBy || 'Admin').slice(0, 120),
        };
        setState((prev) => ({
          ...prev,
          campusWifi: nextWifi,
        }));
      },
      (err) => {
        console.warn('Could not sync campus Wi-Fi settings:', err);
      }
    );

    return () => {
      unsubSessions();
      unsubRecords();
      unsubEnrollments();
      unsubWifi();
    };
  }, [authReady, fbUid, firebaseUser?.emailVerified, currentUserRole]);

  const refreshNetworkStatus = useCallback(
    async (overrideConfig?: CampusWifiConfig): Promise<NetworkCheckResult> => {
      const cfg = overrideConfig ?? state.campusWifi;
      setIsCheckingNetwork(true);
      try {
        const res = await fetch('/api/network/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled: cfg.enabled,
            allowedCidrs: cfg.allowedCidrs,
          }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as NetworkCheckResult;
        setNetworkCheck(data);
        return data;
      } catch {
        const fallback: NetworkCheckResult = {
          allowed: !cfg.enabled,
          clientIp: 'unavailable',
          serverEnforced: false,
          reason: 'verification_service_unavailable',
          checkedAt: new Date().toISOString(),
        };
        setNetworkCheck(fallback);
        return fallback;
      } finally {
        setIsCheckingNetwork(false);
      }
    },
    [state.campusWifi]
  );

  // Check network status when campus Wi-Fi config changes
  useEffect(() => {
    refreshNetworkStatus(state.campusWifi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.campusWifi.enabled, state.campusWifi.allowedCidrs.join(',')]);

  // Hash navigation sync
  useEffect(() => {
    const handleHashChange = () => {
      const next = window.location.hash.replace('#', '') as AppRoute;
      if (next) setRoute(next);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const activeSession = useMemo(
    () => state.sessions.find((s) => s.status === 'active') ?? null,
    [state.sessions]
  );

  // Guard protected routes when unauthenticated
  useEffect(() => {
    const publicRoutes: AppRoute[] = ['landing', 'login', 'register'];
    if (authReady && !currentUser && !publicRoutes.includes(route)) {
      setRoute('login');
    }
  }, [authReady, currentUser, route]);

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      pushToast('success', `Signed in with Google as ${cred.user.displayName || cred.user.email}.`);
      navigate('dashboard');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in was canceled.';
      pushToast('error', msg);
    }
  }, [navigate, pushToast]);

  const login = useCallback(
    (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      const user = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return { ok: false, error: 'No demo account found for that email. Try Google Sign-In or a quick demo button.' };
      }
      if (user.password !== password) {
        return { ok: false, error: 'Incorrect password. Demo password is "password123".' };
      }
      setState((prev) => ({ ...prev, currentUserId: user.id }));
      navigate('dashboard');
      pushToast('success', `Welcome back, ${user.name}.`);
      return { ok: true };
    },
    [state.users, navigate, pushToast]
  );

  const loginAsRole = useCallback(
    (role: UserRole) => {
      const target = state.users.find((u) => u.role === role && !u.isFirebaseUser) ?? state.users.find((u) => u.role === role);
      if (!target) return;
      setState((prev) => ({ ...prev, currentUserId: target.id }));
      navigate('dashboard');
      pushToast('success', `Signed in as ${target.name} (${role}).`);
    },
    [state.users, navigate, pushToast]
  );

  const register = useCallback(
    (payload: { name: string; email: string; password: string; role: 'student' | 'teacher' }) => {
      const normalized = payload.email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      if (payload.password.length < 8) {
        return { ok: false, error: 'Password must be at least 8 characters.' };
      }
      const newUser: User = {
        id: `u-${Date.now()}`,
        name: clampStr(payload.name, 120),
        email: clampStr(normalized, 200),
        password: payload.password,
        role: payload.role,
        department: 'Computer Science & Engineering',
        className: payload.role === 'teacher' ? 'Faculty — CSE' : 'B.Tech CSE — Sec A',
        enrollmentStatus: payload.role === 'student' ? 'not_enrolled' : 'approved',
        avatarInitials: getInitials(payload.name).slice(0, 4),
      };
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        currentUserId: newUser.id,
      }));
      navigate(payload.role === 'student' ? 'enroll' : 'dashboard');
      pushToast('success', `Account created for ${newUser.name}.`);
      return { ok: true };
    },
    [state.users, navigate, pushToast]
  );

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setState((prev) => ({ ...prev, currentUserId: null }));
    navigate('landing');
    pushToast('info', 'You have been signed out.');
  }, [navigate, pushToast]);

  const updateProfile = useCallback(
    async (updates: Partial<Pick<User, 'name' | 'department' | 'className'>>) => {
      if (!currentUser) return;
      const nextName = updates.name ? clampStr(updates.name, 120) : currentUser.name;
      const nextDept = updates.department ? clampStr(updates.department, 120) : currentUser.department;
      const nextClass = updates.className ? clampStr(updates.className, 120) : currentUser.className;
      const nextInitials = getInitials(nextName).slice(0, 4);

      if (currentUser.isFirebaseUser && isCloudConnected) {
        const path = `users/${currentUser.id}`;
        try {
          await updateDoc(doc(db, 'users', currentUser.id), {
            name: nextName,
            department: nextDept,
            className: nextClass,
            avatarInitials: nextInitials,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, name: nextName, department: nextDept, className: nextClass, avatarInitials: nextInitials }
            : u
        ),
      }));
      pushToast('success', 'Profile updated.');
    },
    [currentUser, isCloudConnected, pushToast]
  );

  const submitFaceEnrollment = useCallback(
    async (descriptor: number[], vectorCount: number) => {
      if (!currentUser) return;
      const { dateLabel } = formatNow();
      const boundedDescriptor = descriptor.slice(0, 128);
      while (boundedDescriptor.length < 128) boundedDescriptor.push(0);

      if (currentUser.isFirebaseUser && isCloudConnected) {
        const path = `enrollments/${currentUser.id}`;
        try {
          await setDoc(doc(db, 'enrollments', currentUser.id), {
            userId: currentUser.id,
            userName: clampStr(currentUser.name, 120),
            className: clampStr(currentUser.className, 120),
            status: 'pending',
            consentGiven: true,
            consentTimestamp: dateLabel,
            vectorCount: Math.min(10, Math.max(1, vectorCount)),
            dimensions: 128,
            descriptor: boundedDescriptor,
            submittedAt: dateLabel,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', currentUser.id), {
            enrollmentStatus: 'pending',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      }

      const enrollment: FaceEnrollment = {
        userId: currentUser.id,
        userName: currentUser.name,
        className: currentUser.className,
        status: 'pending',
        consentGiven: true,
        consentTimestamp: dateLabel,
        vectorCount,
        dimensions: 128,
        descriptor: boundedDescriptor,
        submittedAt: dateLabel,
      };
      setState((prev) => {
        const existingIdx = prev.enrollments.findIndex((e) => e.userId === currentUser.id);
        const nextEnrollments = [...prev.enrollments];
        if (existingIdx >= 0) nextEnrollments[existingIdx] = enrollment;
        else nextEnrollments.unshift(enrollment);

        return {
          ...prev,
          enrollments: nextEnrollments,
          users: prev.users.map((u) =>
            u.id === currentUser.id ? { ...u, enrollmentStatus: 'pending' } : u
          ),
        };
      });
      pushToast('success', 'Face descriptors submitted for admin approval.');
    },
    [currentUser, isCloudConnected, pushToast]
  );

  const deleteFaceData = useCallback(async () => {
    if (!currentUser) return;
    if (currentUser.isFirebaseUser && isCloudConnected) {
      const path = `enrollments/${currentUser.id}`;
      try {
        await deleteDoc(doc(db, 'enrollments', currentUser.id));
        await updateDoc(doc(db, 'users', currentUser.id), {
          enrollmentStatus: 'not_enrolled',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
    setState((prev) => ({
      ...prev,
      enrollments: prev.enrollments.filter((e) => e.userId !== currentUser.id),
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, enrollmentStatus: 'not_enrolled' } : u
      ),
    }));
    pushToast('info', 'Your stored 128-D face descriptors have been deleted.');
  }, [currentUser, isCloudConnected, pushToast]);

  const reviewEnrollment = useCallback(
    async (userId: string, decision: 'approved' | 'rejected') => {
      const { dateLabel } = formatNow();
      if (isCloudConnected && currentUser?.role === 'admin' && !userId.startsWith('u-student-')) {
        const path = `enrollments/${userId}`;
        try {
          await updateDoc(doc(db, 'enrollments', userId), {
            status: decision,
            reviewedAt: dateLabel,
            reviewedBy: clampStr(currentUser.name, 120),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', userId), {
            enrollmentStatus: decision,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
      setState((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.userId === userId
            ? { ...e, status: decision, reviewedAt: dateLabel, reviewedBy: currentUser?.name ?? 'Admin' }
            : e
        ),
        users: prev.users.map((u) => (u.id === userId ? { ...u, enrollmentStatus: decision } : u)),
      }));
      pushToast(
        decision === 'approved' ? 'success' : 'warning',
        `Enrollment ${decision === 'approved' ? 'approved' : 'rejected'}.`
      );
    },
    [currentUser, isCloudConnected, pushToast]
  );

  const startSession = useCallback(
    async (classId: string) => {
      const cls = state.classes.find((c) => c.id === classId) ?? state.classes[0];
      const nextId = Math.max(...state.sessions.map((s) => s.id), 100) + 1;
      const docId = `sess_${nextId}`;
      const { dateLabel } = formatNow();
      const token = generateSessionToken();
      const expiresAt = Date.now() + 45_000;

      if (isCloudConnected && currentUser?.isFirebaseUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')) {
        const path = `sessions/${docId}`;
        try {
          await setDoc(doc(db, 'sessions', docId), {
            sessionId: nextId,
            classId: sanitizeId(cls.id),
            subjectCode: clampStr(cls.code, 24),
            subjectName: clampStr(cls.name, 120),
            section: clampStr(cls.section, 80),
            teacherId: currentUser.id,
            teacherName: clampStr(currentUser.name, 120),
            status: 'active',
            startedAt: dateLabel,
            currentToken: token,
            tokenExpiresAt: expiresAt,
            totalEnrolled: cls.totalStudents,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Could not write session to cloud (ensure class exists in Firestore):', err);
        }
      }

      const newSession: AttendanceSession = {
        id: nextId,
        docId,
        classId: cls.id,
        subjectCode: cls.code,
        subjectName: cls.name,
        section: cls.section,
        teacherId: currentUser?.id ?? cls.teacherId,
        teacherName: currentUser?.name ?? cls.teacherName,
        status: 'active',
        startedAt: dateLabel,
        currentToken: token,
        tokenExpiresAt: expiresAt,
        totalEnrolled: cls.totalStudents,
      };
      setState((prev) => ({
        ...prev,
        sessions: [
          newSession,
          ...prev.sessions.map((s) =>
            s.status === 'active' ? { ...s, status: 'ended' as const, endedAt: dateLabel } : s
          ),
        ],
        classes: prev.classes.map((c) =>
          c.id === cls.id ? { ...c, sessionsHeld: c.sessionsHeld + 1 } : c
        ),
      }));
      pushToast('success', `Live QR session #${nextId} started for ${cls.code}.`);
      return newSession;
    },
    [state.classes, state.sessions, currentUser, isCloudConnected, pushToast]
  );

  const endSession = useCallback(
    async (sessionId: number) => {
      const { dateLabel } = formatNow();
      const target = state.sessions.find((s) => s.id === sessionId);
      if (isCloudConnected && target?.docId && currentUser?.isFirebaseUser) {
        try {
          await updateDoc(doc(db, 'sessions', target.docId), {
            status: 'ended',
            endedAt: dateLabel,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if session only existed locally
        }
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'ended', endedAt: dateLabel } : s
        ),
      }));
      pushToast('info', `Session #${sessionId} ended.`);
    },
    [state.sessions, isCloudConnected, currentUser?.isFirebaseUser, pushToast]
  );

  const deleteSession = useCallback(
    async (sessionId: number) => {
      if (!currentUser || (currentUser.role !== 'teacher' && currentUser.role !== 'admin')) {
        pushToast('error', 'Only teachers and administrators can delete sessions.');
        return;
      }
      const target = state.sessions.find((s) => s.id === sessionId);
      if (!target) return;

      if (
        isCloudConnected &&
        currentUser.isFirebaseUser &&
        target.docId &&
        (currentUser.role === 'admin' || target.teacherId === currentUser.id)
      ) {
        const linkedRecords = state.records.filter(
          (r) => r.sessionId === sessionId || (target.docId && r.sessionDocId === target.docId)
        );
        try {
          await deleteDoc(doc(db, 'sessions', target.docId));
          for (const rec of linkedRecords) {
            if (!rec.id.startsWith('rec-') && (currentUser.role === 'admin' || rec.teacherId === currentUser.id)) {
              await deleteDoc(doc(db, 'attendanceRecords', rec.id));
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `sessions/${target.docId}`);
        }
      }

      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
        records: prev.records.filter((r) => r.sessionId !== sessionId),
        classes: prev.classes.map((c) =>
          c.id === target.classId ? { ...c, sessionsHeld: Math.max(0, c.sessionsHeld - 1) } : c
        ),
      }));
      pushToast('info', `Session #${sessionId} (${target.subjectCode}) deleted.`);
    },
    [state.sessions, state.records, isCloudConnected, currentUser, pushToast]
  );

  const rotateSessionToken = useCallback(
    (sessionId: number) => {
      const token = generateSessionToken();
      const expiresAt = Date.now() + 45_000;
      const target = state.sessions.find((s) => s.id === sessionId);
      if (isCloudConnected && target?.docId && currentUser?.isFirebaseUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')) {
        updateDoc(doc(db, 'sessions', target.docId), {
          currentToken: token,
          tokenExpiresAt: expiresAt,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // local fallback if session isn't in cloud
        });
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId && s.status === 'active'
            ? { ...s, currentToken: token, tokenExpiresAt: expiresAt }
            : s
        ),
      }));
      return token;
    },
    [state.sessions, isCloudConnected, currentUser]
  );

  const recordAttendance = useCallback(
    async ({ sessionId, matchScore, livenessPassed }: { sessionId: number; matchScore: number; livenessPassed: boolean }) => {
      if (!currentUser) return { ok: false, error: 'You must be signed in.' };
      const session = state.sessions.find((s) => s.id === sessionId);
      if (!session || session.status !== 'active') {
        return { ok: false, error: 'This attendance session is no longer active.' };
      }

      // Strictly verify campus Wi-Fi IP/CIDR on the server before accepting attendance
      const wifiResult = await refreshNetworkStatus();
      if (!wifiResult.allowed) {
        const reasonMsg =
          wifiResult.reason === 'no_college_ip_configured'
            ? `Attendance blocked: ${state.campusWifi.networkName} IP range is not configured yet. Ask your teacher or admin to add the campus Wi-Fi IP.`
            : wifiResult.reason === 'verification_service_unavailable'
              ? 'Attendance blocked: Unable to verify your campus Wi-Fi connection right now. Please retry.'
              : `Attendance blocked: Connect to ${state.campusWifi.networkName} to mark attendance. Detected IP (${wifiResult.clientIp}) is outside the allowed campus network.`;
        return { ok: false, error: reasonMsg };
      }

      const existing = state.records.find(
        (r) => r.sessionId === sessionId && r.studentId === currentUser.id
      );
      if (existing) {
        return { ok: true, record: existing };
      }
      const { dateLabel, timestamp } = formatNow();
      const recordId = `rec_${Date.now()}`;

      if (isCloudConnected && currentUser.isFirebaseUser && session.docId) {
        try {
          await setDoc(doc(db, 'attendanceRecords', recordId), {
            recordId,
            sessionDocId: session.docId,
            sessionId: session.id,
            classId: sanitizeId(session.classId),
            subjectCode: clampStr(session.subjectCode, 24),
            subjectName: clampStr(session.subjectName, 120),
            section: clampStr(session.section, 80),
            studentId: currentUser.id,
            studentName: clampStr(currentUser.name, 120),
            teacherId: sanitizeId(session.teacherId),
            timestamp,
            dateLabel,
            status: 'Present',
            method: 'QR + Face',
            matchScore: Math.max(0, Math.min(5, matchScore)),
            livenessPassed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // keep local record smooth if session doc was local-only
        }
      }

      const newRecord: AttendanceRecord = {
        id: recordId,
        sessionDocId: session.docId,
        sessionId: session.id,
        classId: session.classId,
        subjectCode: session.subjectCode,
        subjectName: session.subjectName,
        section: session.section,
        studentId: currentUser.id,
        studentName: currentUser.name,
        teacherId: session.teacherId,
        timestamp,
        dateLabel,
        status: 'Present',
        method: 'QR + Face',
        matchScore,
        livenessPassed,
      };
      setState((prev) => ({
        ...prev,
        records: [newRecord, ...prev.records],
      }));
      pushToast('success', `Attendance marked Present for ${session.subjectCode}.`);
      return { ok: true, record: newRecord };
    },
    [currentUser, state.sessions, state.records, state.campusWifi.networkName, refreshNetworkStatus, isCloudConnected, pushToast]
  );

  const overrideAttendanceStatus = useCallback(
    async (recordId: string, status: AttendanceStatus) => {
      if (isCloudConnected && currentUser?.isFirebaseUser && !recordId.startsWith('rec-')) {
        try {
          await updateDoc(doc(db, 'attendanceRecords', recordId), {
            status,
            method: 'Manual Override',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // local fallback
        }
      }
      setState((prev) => ({
        ...prev,
        records: prev.records.map((r) =>
          r.id === recordId ? { ...r, status, method: 'Manual Override' } : r
        ),
      }));
      pushToast('info', `Attendance updated to ${status}.`);
    },
    [isCloudConnected, currentUser?.isFirebaseUser, pushToast]
  );

  const createClass = useCallback(
    async (payload: { code: string; name: string; section: string; department: string; totalStudents: number }) => {
      const classId = `cls_${Date.now()}`;
      const newClass: SubjectClass = {
        id: classId,
        code: clampStr(payload.code, 24).toUpperCase(),
        name: clampStr(payload.name, 120),
        section: clampStr(payload.section, 80),
        department: clampStr(payload.department, 120),
        teacherId: currentUser?.id ?? 'u-teacher-1',
        teacherName: clampStr(currentUser?.name ?? 'Prof. Rohan Verma', 120),
        totalStudents: Math.max(1, Math.min(5000, payload.totalStudents)),
        sessionsHeld: 0,
        studentAttendanceRate: 100,
        overallAttendanceRate: 100,
      };
      if (isCloudConnected && currentUser?.isFirebaseUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')) {
        const path = `classes/${classId}`;
        try {
          await setDoc(doc(db, 'classes', classId), {
            classId,
            ...newClass,
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      setState((prev) => ({ ...prev, classes: [newClass, ...prev.classes] }));
      pushToast('success', `Class ${newClass.code} created.`);
    },
    [currentUser, isCloudConnected, pushToast]
  );

  const deleteClass = useCallback(
    async (classId: string) => {
      if (!currentUser || (currentUser.role !== 'teacher' && currentUser.role !== 'admin')) {
        pushToast('error', 'Only teachers and administrators can delete classes.');
        return;
      }
      const target = state.classes.find((c) => c.id === classId);
      if (!target) return;

      if (
        isCloudConnected &&
        currentUser.isFirebaseUser &&
        (currentUser.role === 'admin' || target.teacherId === currentUser.id)
      ) {
        const linkedSessions = state.sessions.filter((s) => s.classId === classId);
        const linkedRecords = state.records.filter((r) => r.classId === classId);
        try {
          for (const rec of linkedRecords) {
            if (!rec.id.startsWith('rec-') && (currentUser.role === 'admin' || rec.teacherId === currentUser.id)) {
              await deleteDoc(doc(db, 'attendanceRecords', rec.id));
            }
          }
          for (const sess of linkedSessions) {
            if (sess.docId && (currentUser.role === 'admin' || sess.teacherId === currentUser.id)) {
              await deleteDoc(doc(db, 'sessions', sess.docId));
            }
          }
          await deleteDoc(doc(db, 'classes', sanitizeId(classId)));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `classes/${sanitizeId(classId)}`);
        }
      }

      setState((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.id !== classId),
        sessions: prev.sessions.filter((s) => s.classId !== classId),
        records: prev.records.filter((r) => r.classId !== classId),
      }));
      pushToast('info', `Class ${target.code} (${target.name}) deleted.`);
    },
    [state.classes, state.sessions, state.records, isCloudConnected, currentUser, pushToast]
  );

  // Explicit user-triggered starter seed for Firestore (bounded <= 4 docs)
  const seedCloudStarterData = useCallback(async () => {
    if (!isCloudConnected || !currentUser?.isFirebaseUser || (currentUser.role !== 'admin' && currentUser.role !== 'teacher')) {
      pushToast('warning', 'Sign in with an admin or teacher Google account to seed Firestore.');
      return;
    }
    try {
      for (const cls of SEED_CLASSES.slice(0, 4)) {
        const cid = sanitizeId(cls.id);
        await setDoc(doc(db, 'classes', cid), {
          classId: cid,
          code: cls.code,
          name: cls.name,
          section: cls.section,
          department: cls.department,
          teacherId: currentUser.id,
          teacherName: currentUser.name,
          totalStudents: cls.totalStudents,
          sessionsHeld: cls.sessionsHeld,
          studentAttendanceRate: cls.studentAttendanceRate,
          overallAttendanceRate: cls.overallAttendanceRate,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast('success', 'Starter classes synced to Cloud Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'classes');
    }
  }, [isCloudConnected, currentUser, pushToast]);

  const updateCampusWifiConfig = useCallback(
    async (next: Omit<CampusWifiConfig, 'updatedBy'>) => {
      if (!currentUser || (currentUser.role !== 'teacher' && currentUser.role !== 'admin')) {
        pushToast('error', 'Only teachers and administrators can update campus Wi-Fi rules.');
        return;
      }
      const sanitizedRules = Array.from(
        new Set(
          next.allowedCidrs
            .map((r) => r.trim())
            .filter((r) => r.length >= 3 && r.length <= 64)
        )
      ).slice(0, 50);

      const cleanConfig: CampusWifiConfig = {
        enabled: Boolean(next.enabled),
        networkName: clampStr(next.networkName || DEFAULT_CAMPUS_WIFI.networkName, 80) || DEFAULT_CAMPUS_WIFI.networkName,
        allowedCidrs: sanitizedRules,
        updatedBy: clampStr(currentUser.name, 120),
      };

      if (isCloudConnected && currentUser.isFirebaseUser) {
        try {
          await setDoc(doc(db, 'settings', 'campusWifi'), {
            settingId: 'campusWifi',
            enabled: cleanConfig.enabled,
            networkName: cleanConfig.networkName,
            allowedCidrs: cleanConfig.allowedCidrs,
            updatedBy: cleanConfig.updatedBy,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/campusWifi');
        }
      }

      setState((prev) => ({
        ...prev,
        campusWifi: cleanConfig,
      }));
      await refreshNetworkStatus(cleanConfig);
      pushToast('success', 'Campus Wi-Fi attendance policy saved.');
    },
    [currentUser, isCloudConnected, refreshNetworkStatus, pushToast]
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      users: SEED_USERS,
      classes: SEED_CLASSES,
      enrollments: SEED_ENROLLMENTS,
      sessions: SEED_SESSIONS,
      records: SEED_RECORDS,
      campusWifi: DEFAULT_CAMPUS_WIFI,
      currentUserId: state.currentUserId,
      theme: state.theme,
    });
    pushToast('info', 'Demo data restored to defaults.');
  }, [state.currentUserId, state.theme, pushToast]);

  const value: FaceMarkContextValue = {
    route,
    navigate,
    theme: state.theme,
    toggleTheme,
    authReady,
    isCloudConnected,
    users: state.users,
    classes: state.classes,
    enrollments: state.enrollments,
    sessions: state.sessions,
    records: state.records,
    currentUser,
    activeSession,
    toasts,
    pushToast,
    dismissToast,
    loginWithGoogle,
    login,
    loginAsRole,
    register,
    logout,
    updateProfile,
    submitFaceEnrollment,
    deleteFaceData,
    reviewEnrollment,
    startSession,
    endSession,
    deleteSession,
    rotateSessionToken,
    recordAttendance,
    overrideAttendanceStatus,
    createClass,
    deleteClass,
    campusWifi: state.campusWifi,
    networkCheck,
    isCheckingNetwork,
    refreshNetworkStatus,
    updateCampusWifiConfig,
    seedCloudStarterData,
    resetDemoData,
  };

  return <FaceMarkContext.Provider value={value}>{children}</FaceMarkContext.Provider>;
};

export function useFaceMark() {
  const ctx = useContext(FaceMarkContext);
  if (!ctx) {
    throw new Error('useFaceMark must be used within FaceMarkProvider');
  }
  return ctx;
}
