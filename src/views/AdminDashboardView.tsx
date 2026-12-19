import React from 'react';
import { CheckCircle2, Download, GraduationCap, School, Users } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import { exportAttendanceCsv } from '../utils/biometrics';
import { DashboardShell } from '../components/DashboardShell';
import { CampusWifiCard } from '../components/CampusWifiCard';

export const AdminDashboardView: React.FC = () => {
  const { currentUser, users, classes, enrollments, records, reviewEnrollment, pushToast } =
    useFaceMark();
  if (!currentUser) return null;

  const pendingEnrollments = enrollments.filter((e) => e.status === 'pending');
  const reviewedEnrollments = enrollments.filter((e) => e.status === 'approved' || e.status === 'rejected');
  const approvedExtra = enrollments.filter((e) => e.status === 'approved').length - 1;

  const studentCount = 480 + users.filter((u) => u.role === 'student').length;
  const teacherCount = 27 + users.filter((u) => u.role === 'teacher').length;
  const classCount = 12 + classes.length;
  const approvedCount = 412 + Math.max(0, approvedExtra);

  const handleExport = () => {
    exportAttendanceCsv(records, 'facemark-admin-report.csv');
    pushToast('success', 'CSV attendance report downloaded.');
  };

  return (
    <DashboardShell
      title={`Hi, ${currentUser.name}`}
      subtitle="System-wide overview, user management, and face enrollment approvals"
      headerAction={
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high/85 border border-light-outline-variant dark:border-dark-outline-variant font-semibold text-[14px] hover:border-light-primary dark:hover:border-dark-secondary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-[17px] h-[17px]" />
          <span>Export CSV Report</span>
        </button>
      }
    >
      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Students
            </span>
            <Users className="w-[18px] h-[18px] text-light-secondary dark:text-dark-secondary" />
          </div>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {studentCount}
          </p>
          <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {approvedCount} face vectors approved
          </span>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Teachers
            </span>
            <GraduationCap className="w-[18px] h-[18px] text-light-secondary dark:text-dark-secondary" />
          </div>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {teacherCount}
          </p>
          <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Active faculty accounts
          </span>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Classes
            </span>
            <School className="w-[18px] h-[18px] text-light-secondary dark:text-dark-secondary" />
          </div>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums">
            {classCount}
          </p>
          <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Across 4 departments
          </span>
        </article>

        <article className="h-full p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 shadow-sm flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Overall Attendance %
            </span>
            <CheckCircle2 className="w-[18px] h-[18px] text-success" />
          </div>
          <p className="font-headline font-bold text-[34px] leading-tight tabular-nums text-success">
            88.7%
          </p>
          <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Verified this month
          </span>
        </article>
      </section>

      {/* College Wi-Fi Policy */}
      <CampusWifiCard />

      {/* Pending Face Enrollment Approvals */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline font-semibold text-[20px]">
            Pending Face Enrollment Approvals
          </h2>
          <span className="text-[13px] font-semibold text-warning tabular-nums">
            {pendingEnrollments.length} Awaiting Review
          </span>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container dark:bg-dark-surface-container-high/80 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <tr>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Student
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Class
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Vectors
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Submitted
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
              {pendingEnrollments.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    All face enrollment requests have been reviewed.
                  </td>
                </tr>
              ) : (
                pendingEnrollments.map((item) => (
                  <tr key={item.userId} className="hover:bg-light-surface-container/50 dark:hover:bg-dark-surface-container-high/40 transition-colors">
                    <td className="px-5 py-3.5 text-[14px] font-semibold whitespace-nowrap">
                      {item.userName}
                    </td>
                    <td className="px-5 py-3.5 text-[14px] whitespace-nowrap">{item.className}</td>
                    <td className="px-5 py-3.5 font-mono text-[13px] tabular-nums whitespace-nowrap">
                      {item.vectorCount} × {item.dimensions}-d
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[13px] tabular-nums whitespace-nowrap">
                      {item.submittedAt}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => reviewEnrollment(item.userId, 'approved')}
                          className="min-h-[34px] px-3.5 rounded-lg bg-success/20 text-success border border-success/40 text-[12px] font-semibold hover:bg-success/30 transition-colors cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewEnrollment(item.userId, 'rejected')}
                          className="min-h-[34px] px-3.5 rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-[12px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recently Reviewed */}
      {reviewedEnrollments.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-headline font-semibold text-[18px]">Recently Reviewed</h2>
          <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 px-5">
            {reviewedEnrollments.map((item) => (
              <div key={item.userId} className="py-3.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <div className="flex flex-col">
                  <span className="font-semibold">{item.userName}</span>
                  <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.className} · {item.vectorCount} × {item.dimensions}-d descriptor
                  </span>
                </div>
                <span
                  className={`text-[13px] font-semibold capitalize ${
                    item.status === 'approved'
                      ? 'text-success'
                      : 'text-light-error dark:text-dark-error'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </DashboardShell>
  );
};
