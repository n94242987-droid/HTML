import React from 'react';
import { AlertTriangle, QrCode, ScanFace, Wifi, WifiOff } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import { DashboardShell } from '../components/DashboardShell';

export const StudentDashboardView: React.FC = () => {
  const { currentUser, classes, records, activeSession, campusWifi, networkCheck, navigate } = useFaceMark();
  if (!currentUser) return null;

  const isWifiAllowed = networkCheck ? networkCheck.allowed : !campusWifi.enabled;

  const studentRecords = records.filter((r) => r.studentId === currentUser.id);
  const extraPresent = studentRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  const totalAttended = 44 + Math.max(0, extraPresent - 3);
  const lowAttendanceClass = classes.find((c) => c.studentAttendanceRate < 75);

  const overallAvg =
    classes.reduce((acc, c) => acc + c.studentAttendanceRate, 0) / Math.max(classes.length, 1);

  const statusMeta =
    currentUser.enrollmentStatus === 'approved'
      ? { label: 'Approved', className: 'text-success' }
      : currentUser.enrollmentStatus === 'pending'
        ? { label: 'Pending Review', className: 'text-warning' }
        : currentUser.enrollmentStatus === 'rejected'
          ? { label: 'Rejected', className: 'text-light-error dark:text-dark-error' }
          : { label: 'Not Enrolled', className: 'text-warning' };

  return (
    <DashboardShell
      title={`Hi, ${currentUser.name}`}
      subtitle="Track your subject attendance and verify check-ins with QR + Face"
      headerAction={
        <button
          type="button"
          onClick={() => navigate('scan')}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-md transition-transform duration-150 hover:scale-[1.02] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <QrCode className="w-[18px] h-[18px]" />
          <span>Scan Attendance</span>
        </button>
      }
    >
      {/* College Wi-Fi Check Banner */}
      <div
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
          isWifiAllowed
            ? 'bg-success/10 border-success/40 text-success'
            : 'bg-light-error-container/75 dark:bg-dark-error-container/75 border-light-error/40 dark:border-dark-error/40 text-light-on-error-container dark:text-dark-on-error-container'
        }`}
      >
        <div className="flex items-center gap-2.5 text-[14px]">
          {isWifiAllowed ? <Wifi className="w-5 h-5 shrink-0" /> : <WifiOff className="w-5 h-5 shrink-0" />}
          <span>
            {isWifiAllowed
              ? networkCheck?.reason === 'enforcement_disabled'
                ? 'College Wi-Fi enforcement is currently off.'
                : `Connected to ${campusWifi.networkName} — attendance scanning enabled.`
              : `Connect to ${campusWifi.networkName} to submit attendance (${networkCheck?.clientIp ?? 'checking IP'}).`}
          </span>
        </div>
      </div>

      {/* Low Attendance Alert Banner */}
      {lowAttendanceClass && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-warning/15 border border-warning/40 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-[14px]">
            <AlertTriangle className="w-5 h-5 text-warning shrink-0" />
            <span>
              Low-attendance warning:{' '}
              <strong>
                {lowAttendanceClass.code} {lowAttendanceClass.name}
              </strong>{' '}
              is at {lowAttendanceClass.studentAttendanceRate.toFixed(1)}% (below 75% threshold).
            </span>
          </div>
          <span className="text-[12px] font-semibold text-warning whitespace-nowrap">
            Action Recommended
          </span>
        </div>
      )}

      {/* Active Session Banner */}
      {activeSession && (
        <div className="p-5 rounded-2xl bg-light-surface-container-low/90 dark:bg-dark-surface-container/80 border border-light-secondary/40 dark:border-dark-secondary/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[12px] text-light-secondary dark:text-dark-secondary">
              Live Session #{activeSession.id} · Active Now
            </span>
            <h2 className="font-headline font-semibold text-[17px]">
              {activeSession.subjectCode} {activeSession.subjectName} — {activeSession.section}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('scan')}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold hover:border-light-primary dark:hover:border-dark-secondary transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Open Scanner</span>
          </button>
        </div>
      )}

      {/* Student KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Overall Attendance %
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums text-success">
            {overallAvg.toFixed(1)}%
          </p>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Subjects Enrolled
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {classes.length}
          </p>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Classes Attended
          </span>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {totalAttended}
          </p>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Face Enrollment
          </span>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className={`font-headline font-bold text-[22px] ${statusMeta.className}`}>
              {statusMeta.label}
            </span>
            <button
              type="button"
              onClick={() => navigate('enroll')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-light-primary dark:text-dark-secondary hover:underline cursor-pointer"
            >
              <ScanFace className="w-3.5 h-3.5" />
              <span>{currentUser.enrollmentStatus === 'approved' ? 'Update' : 'Enroll'}</span>
            </button>
          </div>
        </article>
      </section>

      {/* Subject-Wise Breakdown */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline font-semibold text-[20px]">Subject-Wise Breakdown</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((cls) => {
            const isLow = cls.studentAttendanceRate < 75;
            const attended = Math.round((cls.studentAttendanceRate / 100) * cls.sessionsHeld);
            return (
              <article
                key={cls.id}
                className={`p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border flex flex-col gap-3 ${
                  isLow
                    ? 'border-warning/50'
                    : 'border-light-outline-variant/60 dark:border-dark-outline-variant/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-headline font-semibold text-[16px]">
                    {cls.code} {cls.name}
                  </h3>
                  <span
                    className={`font-mono text-[13px] font-bold tabular-nums ${
                      isLow ? 'text-warning' : 'text-success'
                    }`}
                  >
                    {cls.studentAttendanceRate.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isLow ? 'bg-warning' : 'bg-success'
                    }`}
                    style={{ width: `${Math.min(100, cls.studentAttendanceRate)}%` }}
                  />
                </div>
                <span className={`text-[13px] ${isLow ? 'text-warning' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>
                  {attended} of {cls.sessionsHeld} sessions attended
                  {isLow ? ' · Below 75%' : ''}
                </span>
              </article>
            );
          })}
        </div>
      </section>
    </DashboardShell>
  );
};
