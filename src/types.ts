export type UserRole = 'student' | 'teacher' | 'admin';

export type EnrollmentStatus = 'not_enrolled' | 'pending' | 'approved' | 'rejected';

export type AttendanceStatus = 'Present' | 'Late' | 'Absent';

export type AttendanceMethod = 'QR + Face' | 'Manual Override' | 'Manual';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'enroll'
  | 'scan'
  | 'sessions'
  | 'history'
  | 'analytics'
  | 'profile';

export interface FaceEnrollment {
  userId: string;
  userName: string;
  className: string;
  status: EnrollmentStatus;
  consentGiven: boolean;
  consentTimestamp: string;
  vectorCount: number;
  dimensions: number;
  descriptor: number[]; // 128-d averaged normalized numeric embedding (no raw images)
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
  className: string;
  enrollmentStatus: EnrollmentStatus;
  avatarInitials: string;
  isFirebaseUser?: boolean;
}

export interface SubjectClass {
  id: string;
  code: string;
  name: string;
  section: string;
  department: string;
  teacherId: string;
  teacherName: string;
  totalStudents: number;
  sessionsHeld: number;
  studentAttendanceRate: number;
  overallAttendanceRate: number;
}

export interface AttendanceSession {
  id: number;
  docId?: string;
  classId: string;
  subjectCode: string;
  subjectName: string;
  section: string;
  teacherId: string;
  teacherName: string;
  status: 'active' | 'ended';
  startedAt: string;
  endedAt?: string;
  currentToken: string;
  tokenExpiresAt: number;
  totalEnrolled: number;
}

export interface AttendanceRecord {
  id: string;
  sessionDocId?: string;
  sessionId: number;
  classId: string;
  subjectCode: string;
  subjectName: string;
  section: string;
  studentId: string;
  studentName: string;
  teacherId?: string;
  timestamp: string;
  dateLabel: string;
  status: AttendanceStatus;
  method: AttendanceMethod;
  matchScore: number | null;
  livenessPassed: boolean;
}

export interface CampusWifiConfig {
  enabled: boolean;
  networkName: string;
  allowedCidrs: string[];
  updatedBy: string;
}

export interface NetworkCheckResult {
  allowed: boolean;
  clientIp: string;
  serverEnforced: boolean;
  matchedRule?: string;
  reason: string;
  checkedAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}
