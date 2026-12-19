import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Play, RefreshCw, Square, Trash2, X } from 'lucide-react';
import { AttendanceRecord, AttendanceSession, AttendanceStatus } from '../types';
import { useFaceMark } from '../store/FaceMarkContext';
import { DashboardShell } from '../components/DashboardShell';

export const TeacherDashboardView: React.FC = () => {
  const {
    currentUser,
    classes,
    sessions,
    records,
    activeSession,
    startSession,
    endSession,
    deleteSession,
    rotateSessionToken,
    overrideAttendanceStatus,
    pushToast,
    navigate,
  } = useFaceMark();

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [copied, setCopied] = useState(false);
  const [showStartModal, setShowStartModal] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<AttendanceSession | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);

  // Live 45-second QR rotation countdown
  useEffect(() => {
    if (!activeSession) return undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((activeSession.tokenExpiresAt - Date.now()) / 1000));
      if (remaining === 0) {
        rotateSessionToken(activeSession.id);
        setSecondsLeft(45);
      } else {
        setSecondsLeft(remaining);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, rotateSessionToken]);

  // Render real QR code onto canvas whenever token changes
  useEffect(() => {
    if (!activeSession || !qrCanvasRef.current) return;
    const payload = JSON.stringify({
      session_id: activeSession.id,
      token: activeSession.currentToken,
      subject: activeSession.subjectCode,
    });
    QRCode.toCanvas(
      qrCanvasRef.current,
      payload,
      {
        width: 196,
        margin: 1,
        color: {
          dark: '#11131B',
          light: '#FFFFFF',
        },
      },
      () => {
        // ignore rendering errors gracefully
      }
    );
  }, [activeSession?.id, activeSession?.currentToken]);

  if (!currentUser) return null;

  const liveFeed = activeSession
    ? records.filter((r) => r.sessionId === activeSession.id)
    : records.slice(0, 6);

  const presentCount = activeSession
    ? 30 + liveFeed.filter((r) => r.status === 'Present' || r.status === 'Late').length
    : 0;

  const totalSessionsHeld = classes.reduce((acc, c) => acc + c.sessionsHeld, 0);
  const avgAttendance =
    classes.reduce((acc, c) => acc + c.overallAttendanceRate, 0) / Math.max(classes.length, 1);

  const handleCopyToken = async () => {
    if (!activeSession) return;
    try {
      await navigator.clipboard.writeText(activeSession.currentToken);
      setCopied(true);
      pushToast('success', 'Session token copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('info', `Token: ${activeSession.currentToken}`);
    }
  };

  const handleStartSubmit = () => {
    const targetId = classes.some((c) => c.id === selectedClassId) ? selectedClassId : classes[0]?.id;
    if (!targetId) {
      pushToast('warning', 'Create a class first before starting a live session.');
      return;
    }
    startSession(targetId);
    setShowStartModal(false);
  };

  return (
    <DashboardShell
      title={`Hi, ${currentUser.name}`}
      subtitle="Live QR session controller and real-time classroom attendance feed"
      headerAction={
        <button
          type="button"
          onClick={() => setShowStartModal(true)}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-md transition-transform duration-150 hover:scale-[1.02] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-[16px] h-[16px]" />
          <span>Start Session</span>
        </button>
      }
    >
      {/* Teacher KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            My Classes
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {classes.length}
          </p>
        </article>
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sessions Held
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {totalSessionsHeld}
          </p>
        </article>
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Average Attendance %
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums text-success">
            {avgAttendance.toFixed(1)}%
          </p>
        </article>
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Today&apos;s Sessions
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {sessions.filter((s) => s.startedAt.startsWith('2026-12-19')).length + 1}
          </p>
        </article>
      </section>

      {/* Live QR + Real-Time Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Live QR Panel */}
        <div className="lg:col-span-5 p-6 sm:p-7 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-lg flex flex-col items-center justify-between gap-6">
          {activeSession ? (
            <>
              <div className="w-full flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <h2 className="font-headline font-semibold text-[19px]">
                    {activeSession.subjectCode} {activeSession.subjectName}
                  </h2>
                  <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Live Session #{activeSession.id} · {activeSession.section}
                  </span>
                </div>
                <span className="text-[12px] font-semibold text-success whitespace-nowrap">
                  Active
                </span>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="p-4 rounded-2xl bg-white border border-light-outline-variant shadow-inner">
                  <canvas ref={qrCanvasRef} aria-label="Live rotating QR code" />
                </div>
                <div className="flex items-center gap-2 font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{activeSession.currentToken}</span>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    aria-label="Copy live token"
                    className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      rotateSessionToken(activeSession.id);
                      setSecondsLeft(45);
                    }}
                    aria-label="Rotate QR token now"
                    className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="w-full flex items-center justify-between gap-4 pt-2 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                <div className="flex flex-col">
                  <span className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Token Rotates In
                  </span>
                  <span className="font-headline font-bold text-[24px] text-light-secondary dark:text-dark-secondary tabular-nums">
                    {secondsLeft}s
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => endSession(activeSession.id)}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-semibold text-[14px] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>End Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionToDelete(activeSession)}
                    aria-label="Delete active session"
                    className="inline-flex items-center justify-center min-h-[42px] px-3.5 rounded-xl bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-semibold text-[14px] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="my-auto py-12 flex flex-col items-center text-center gap-4">
              <p className="font-headline font-semibold text-[18px]">No active QR session</p>
              <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                Start a live session to broadcast a rotating 45-second QR code for classroom check-ins.
              </p>
              <button
                type="button"
                onClick={() => setShowStartModal(true)}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Start Session</span>
              </button>
            </div>
          )}
        </div>

        {/* Real-Time Attendance Feed */}
        <div className="lg:col-span-7 p-6 sm:p-7 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-lg flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline font-semibold text-[19px]">Real-Time Attendance Feed</h2>
            <span className="font-mono text-[13px] text-light-secondary dark:text-dark-secondary tabular-nums">
              {activeSession ? `${Math.min(presentCount, activeSession.totalEnrolled)} / ${activeSession.totalEnrolled} Present` : `${liveFeed.length} Recent`}
            </span>
          </div>

          <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
            {liveFeed.length === 0 ? (
              <p className="py-10 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Waiting for students to scan the live QR code...
              </p>
            ) : (
              liveFeed.map((record) => (
                <div
                  key={record.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex flex-col">
                    <span className="font-semibold text-[15px]">{record.studentName}</span>
                    <span className="font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {record.timestamp} · {record.method} · {record.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {record.matchScore !== null && (
                      <span className="font-mono text-[12px] font-semibold text-success tabular-nums">
                        Match {record.matchScore.toFixed(2)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingRecord(record)}
                      className="min-h-[34px] px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-[12px] font-semibold hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer"
                    >
                      Edit Status
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Manage Sessions */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline font-semibold text-[20px]">Manage Sessions</h2>
          <button
            type="button"
            onClick={() => navigate('sessions')}
            className="text-[13px] font-semibold text-light-secondary dark:text-dark-secondary hover:underline cursor-pointer"
          >
            View All Classes &amp; Sessions
          </button>
        </div>
        <div className="w-full overflow-x-auto rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container dark:bg-dark-surface-container-high/80 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <tr>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Session
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Subject
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Started
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Status
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
              {sessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    No sessions recorded yet.
                  </td>
                </tr>
              ) : (
                sessions.slice(0, 6).map((sess) => {
                  const canDeleteRow =
                    !currentUser.isFirebaseUser ||
                    currentUser.role === 'admin' ||
                    sess.teacherId === currentUser.id ||
                    sess.teacherId.startsWith('u-teacher-');
                  return (
                    <tr key={sess.id}>
                      <td className="px-5 py-3.5 font-mono text-[13px] tabular-nums whitespace-nowrap">
                        #{sess.id}
                      </td>
                      <td className="px-5 py-3.5 text-[14px] whitespace-nowrap">
                        {sess.subjectCode} {sess.subjectName}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[13px] tabular-nums whitespace-nowrap">
                        {sess.startedAt}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-[13px] font-semibold capitalize whitespace-nowrap ${
                          sess.status === 'active'
                            ? 'text-success'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {sess.status}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {sess.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => endSession(sess.id)}
                              className="min-h-[34px] px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-[12px] font-semibold cursor-pointer"
                            >
                              End
                            </button>
                          )}
                          {canDeleteRow && (
                            <button
                              type="button"
                              onClick={() => setSessionToDelete(sess)}
                              aria-label={`Delete session ${sess.id}`}
                              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-light-error-container/80 dark:bg-dark-error-container/80 text-light-on-error-container dark:text-dark-on-error-container text-[12px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Start Session Modal */}
      {showStartModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-semibold text-[20px]">Start Live QR Session</h3>
              <button
                type="button"
                onClick={() => setShowStartModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold">Select Class / Subject</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full min-h-[44px] px-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStartModal(false)}
                className="min-h-[40px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high text-[14px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartSubmit}
                className="min-h-[40px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[14px] font-semibold cursor-pointer"
              >
                Launch QR Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Attendance Status Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-headline font-semibold text-[18px]">Manual Override</h3>
                <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {editingRecord.studentName} · {editingRecord.subjectCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['Present', 'Late', 'Absent'] as AttendanceStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    overrideAttendanceStatus(editingRecord.id, status);
                    setEditingRecord(null);
                  }}
                  className={`min-h-[42px] rounded-xl text-[13px] font-semibold border transition-colors cursor-pointer ${
                    editingRecord.status === status
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container border-transparent'
                      : 'bg-light-surface-container dark:bg-dark-surface-container-high border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Session Modal */}
      {sessionToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline font-semibold text-[20px]">Delete Session #{sessionToDelete.id}?</h3>
                <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {sessionToDelete.subjectCode} {sessionToDelete.subjectName} · {sessionToDelete.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSessionToDelete(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This will permanently remove session #{sessionToDelete.id} and{' '}
              <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                {records.filter((r) => r.sessionId === sessionToDelete.id).length} linked attendance{' '}
                {records.filter((r) => r.sessionId === sessionToDelete.id).length === 1 ? 'record' : 'records'}
              </span>
              . This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingSession}
                onClick={() => setSessionToDelete(null)}
                className="min-h-[40px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high text-[14px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingSession}
                onClick={async () => {
                  setIsDeletingSession(true);
                  try {
                    await deleteSession(sessionToDelete.id);
                    setSessionToDelete(null);
                  } finally {
                    setIsDeletingSession(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingSession ? 'Deleting...' : 'Delete Session'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
