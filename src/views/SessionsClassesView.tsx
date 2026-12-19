import React, { useState } from 'react';
import { CloudUpload, Play, Plus, Trash2, X } from 'lucide-react';
import { AttendanceSession, SubjectClass } from '../types';
import { useFaceMark } from '../store/FaceMarkContext';
import { DashboardShell } from '../components/DashboardShell';
import { CampusWifiCard } from '../components/CampusWifiCard';

export const SessionsClassesView: React.FC = () => {
  const {
    currentUser,
    isCloudConnected,
    classes,
    sessions,
    records,
    startSession,
    endSession,
    deleteSession,
    createClass,
    deleteClass,
    seedCloudStarterData,
    navigate,
  } = useFaceMark();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<AttendanceSession | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);
  const [classToDelete, setClassToDelete] = useState<SubjectClass | null>(null);
  const [isDeletingClass, setIsDeletingClass] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState('B.Tech CSE — Sec A');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [totalStudents, setTotalStudents] = useState(42);

  if (!currentUser) return null;

  const canManage = currentUser.role === 'teacher' || currentUser.role === 'admin';

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await createClass({ code, name, section, department, totalStudents: Number(totalStudents) || 40 });
    setCode('');
    setName('');
    setShowCreateModal(false);
  };

  return (
    <DashboardShell
      title="Sessions & Classes"
      subtitle="Manage course sections, launch live rotating QR sessions, and review past runs"
      headerAction={
        canManage ? (
          <div className="flex items-center gap-2">
            {isCloudConnected && currentUser.isFirebaseUser && (
              <button
                type="button"
                onClick={() => seedCloudStarterData()}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-semibold text-[13px] cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" />
                <span>Sync Starter Classes</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-md cursor-pointer"
            >
              <Plus className="w-[18px] h-[18px]" />
              <span>New Class</span>
            </button>
          </div>
        ) : undefined
      }
    >
      {/* College Wi-Fi Attendance Policy */}
      {canManage && <CampusWifiCard />}

      {/* Class Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {classes.length === 0 ? (
          <div className="md:col-span-2 p-10 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No classes created yet. Click <strong>New Class</strong> to add one.
          </div>
        ) : (
          classes.map((cls) => {
            const activeForClass = sessions.find((s) => s.classId === cls.id && s.status === 'active');
            const canDeleteClass =
              canManage &&
              (!currentUser.isFirebaseUser ||
                currentUser.role === 'admin' ||
                cls.teacherId === currentUser.id ||
                cls.teacherId.startsWith('u-teacher-'));
            return (
              <article
                key={cls.id}
                className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[12px] text-light-secondary dark:text-dark-secondary">
                      {cls.code} · {cls.section}
                    </span>
                    <h2 className="font-headline font-semibold text-[19px] mt-0.5">{cls.name}</h2>
                    <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      {cls.teacherName} · {cls.totalStudents} students · {cls.sessionsHeld} sessions held
                    </p>
                  </div>
                  <span
                    className={`font-mono text-[14px] font-bold tabular-nums ${
                      cls.overallAttendanceRate < 75 ? 'text-warning' : 'text-success'
                    }`}
                  >
                    {cls.overallAttendanceRate.toFixed(1)}%
                  </span>
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                    <div>
                      {canDeleteClass && (
                        <button
                          type="button"
                          onClick={() => setClassToDelete(cls)}
                          aria-label={`Delete class ${cls.code}`}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-light-error-container/80 dark:bg-dark-error-container/80 text-light-on-error-container dark:text-dark-on-error-container text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {activeForClass ? (
                        <>
                          <button
                            type="button"
                            onClick={() => navigate('dashboard')}
                            className="min-h-[38px] px-4 rounded-xl bg-success/15 text-success border border-success/40 text-[13px] font-semibold cursor-pointer"
                          >
                            View Live QR
                          </button>
                          <button
                            type="button"
                            onClick={() => endSession(activeForClass.id)}
                            className="min-h-[38px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer"
                          >
                            End Session
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await startSession(cls.id);
                            navigate('dashboard');
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[13px] font-semibold cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Start Live QR</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Session Log */}
      <section className="flex flex-col gap-3">
        <h2 className="font-headline font-semibold text-[20px]">Recent Sessions</h2>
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
                  Token
                </th>
                {canManage && (
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
              {sessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 6 : 5}
                    className="px-5 py-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    No sessions recorded yet.
                  </td>
                </tr>
              ) : (
                sessions.map((sess) => {
                  const canDeleteRow =
                    canManage &&
                    (!currentUser.isFirebaseUser ||
                      currentUser.role === 'admin' ||
                      sess.teacherId === currentUser.id ||
                      sess.teacherId.startsWith('u-teacher-'));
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
                      <td className="px-5 py-3.5 font-mono text-[12px] text-right whitespace-nowrap">
                        {sess.currentToken}
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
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
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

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

      {/* Confirm Delete Class Modal */}
      {classToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline font-semibold text-[20px]">Delete Class {classToDelete.code}?</h3>
                <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {classToDelete.name} · {classToDelete.section}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClassToDelete(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This will permanently remove <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">{classToDelete.code}</span> along with{' '}
              <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                {sessions.filter((s) => s.classId === classToDelete.id).length} linked{' '}
                {sessions.filter((s) => s.classId === classToDelete.id).length === 1 ? 'session' : 'sessions'}
              </span>{' '}
              and{' '}
              <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                {records.filter((r) => r.classId === classToDelete.id).length} attendance{' '}
                {records.filter((r) => r.classId === classToDelete.id).length === 1 ? 'record' : 'records'}
              </span>
              . This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingClass}
                onClick={() => setClassToDelete(null)}
                className="min-h-[40px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high text-[14px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingClass}
                onClick={async () => {
                  setIsDeletingClass(true);
                  try {
                    await deleteClass(classToDelete.id);
                    setClassToDelete(null);
                  } finally {
                    setIsDeletingClass(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingClass ? 'Deleting...' : 'Delete Class'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Class Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClass}
            className="w-full max-w-md p-6 rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-semibold text-[20px]">Create New Class</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold">Subject Code</span>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS-405"
                className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold">Subject Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Compiler Design"
                className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold">Section</span>
                <input
                  type="text"
                  required
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold">Total Students</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={totalStudents}
                  onChange={(e) => setTotalStudents(Number(e.target.value))}
                  className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold">Department</span>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="min-h-[42px] px-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="min-h-[40px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high text-[14px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container text-[14px] font-semibold cursor-pointer"
              >
                Create Class
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
};
