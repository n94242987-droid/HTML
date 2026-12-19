import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Download, Search } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import { exportAttendanceCsv } from '../utils/biometrics';
import { DashboardShell } from '../components/DashboardShell';

export const HistoryAnalyticsView: React.FC = () => {
  const { classes, records, theme, pushToast } = useFaceMark();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Present' | 'Late' | 'Absent'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');

  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const subjectCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        !search.trim() ||
        r.studentName.toLowerCase().includes(search.toLowerCase()) ||
        r.subjectName.toLowerCase().includes(search.toLowerCase()) ||
        r.subjectCode.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchSubject = subjectFilter === 'ALL' || r.subjectCode === subjectFilter;
      return matchSearch && matchStatus && matchSubject;
    });
  }, [records, search, statusFilter, subjectFilter]);

  useEffect(() => {
    const tickColor = theme === 'dark' ? '#C3C6D7' : '#434655';
    const gridColor = theme === 'dark' ? 'rgba(67, 70, 85, 0.35)' : 'rgba(195, 198, 215, 0.55)';

    let trendChart: Chart | null = null;
    let subjectChart: Chart | null = null;

    if (trendCanvasRef.current) {
      trendChart = new Chart(trendCanvasRef.current, {
        type: 'line',
        data: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          datasets: [
            {
              label: 'Attendance %',
              data: [86, 89, 84, 91, 93, 89],
              borderColor: theme === 'dark' ? '#4CD7F6' : '#004AC6',
              backgroundColor:
                theme === 'dark' ? 'rgba(76, 215, 246, 0.14)' : 'rgba(0, 74, 198, 0.12)',
              fill: true,
              tension: 0.35,
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: {
              min: 60,
              max: 100,
              ticks: { color: tickColor, callback: (v) => `${v}%` },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    if (subjectCanvasRef.current) {
      subjectChart = new Chart(subjectCanvasRef.current, {
        type: 'bar',
        data: {
          labels: classes.map((c) => c.code),
          datasets: [
            {
              label: 'Attendance %',
              data: classes.map((c) => c.overallAttendanceRate),
              backgroundColor: classes.map((c) =>
                c.overallAttendanceRate < 75 ? '#F59E0B' : c.overallAttendanceRate >= 90 ? '#10B981' : '#2563EB'
              ),
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { display: false } },
            y: {
              min: 0,
              max: 100,
              ticks: { color: tickColor, callback: (v) => `${v}%` },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    return () => {
      trendChart?.destroy();
      subjectChart?.destroy();
    };
  }, [classes, theme]);

  const bestSubject = useMemo(
    () => [...classes].sort((a, b) => b.overallAttendanceRate - a.overallAttendanceRate)[0],
    [classes]
  );
  const weakestSubject = useMemo(
    () => [...classes].sort((a, b) => a.overallAttendanceRate - b.overallAttendanceRate)[0],
    [classes]
  );

  const handleExport = () => {
    exportAttendanceCsv(filteredRecords, 'facemark-history-analytics.csv');
    pushToast('success', `Exported ${filteredRecords.length} attendance records to CSV.`);
  };

  return (
    <DashboardShell
      title="Attendance Analytics & History"
      subtitle="Trend insights, subject comparisons, and exportable attendance logs"
      headerAction={
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] shadow-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-[17px] h-[17px]" />
          <span>Export CSV Report</span>
        </button>
      }
    >
      {/* Analytics Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <article className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Overall Attendance %
          </span>
          <p className="font-headline font-bold text-[32px] text-success tabular-nums">88.7%</p>
        </article>
        <article className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Best Subject
          </span>
          <p className="font-headline font-semibold text-[19px] leading-snug">
            {bestSubject ? `${bestSubject.code} ${bestSubject.name}` : '—'}
          </p>
        </article>
        <article className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Weakest Subject
          </span>
          <p className="font-headline font-semibold text-[19px] leading-snug text-warning">
            {weakestSubject ? `${weakestSubject.code} ${weakestSubject.name}` : '—'}
          </p>
        </article>
        <article className="p-6 rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Students Below 75%
          </span>
          <p className="font-headline font-bold text-[32px] text-warning tabular-nums">6</p>
        </article>
      </section>

      {/* Interactive Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-4">
          <h2 className="font-headline font-semibold text-[19px]">Attendance Trend Over Time</h2>
          <div className="h-[250px] relative">
            <canvas ref={trendCanvasRef} aria-label="Attendance trend line chart" />
          </div>
        </div>
        <div className="p-6 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-4">
          <h2 className="font-headline font-semibold text-[19px]">Subject-Wise Attendance</h2>
          <div className="h-[250px] relative">
            <canvas ref={subjectCanvasRef} aria-label="Subject-wise attendance bar chart" />
          </div>
        </div>
      </section>

      {/* History Table & Filters */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline font-semibold text-[20px]">Attendance History</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or subject"
                className="min-h-[38px] pl-9 pr-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[13px] w-56"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="min-h-[38px] px-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[13px]"
            >
              <option value="ALL">All Subjects</option>
              {classes.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-high">
              {(['ALL', 'Present', 'Late', 'Absent'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container dark:bg-dark-surface-container-high/80 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <tr>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Date
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Student
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Subject
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Class
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Status
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Method
                </th>
                <th scope="col" className="px-5 py-3.5 text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                  Match Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    No attendance records match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const statusClass =
                    rec.status === 'Present'
                      ? 'text-success'
                      : rec.status === 'Late'
                        ? 'text-warning'
                        : 'text-light-error dark:text-dark-error';
                  return (
                    <tr key={rec.id} className="hover:bg-light-surface-container/50 dark:hover:bg-dark-surface-container-high/40 transition-colors">
                      <td className="px-5 py-3.5 font-mono text-[13px] tabular-nums whitespace-nowrap">
                        {rec.dateLabel}
                      </td>
                      <td className="px-5 py-3.5 text-[14px] font-medium whitespace-nowrap">
                        {rec.studentName}
                      </td>
                      <td className="px-5 py-3.5 text-[14px] whitespace-nowrap">
                        {rec.subjectCode} {rec.subjectName}
                      </td>
                      <td className="px-5 py-3.5 text-[14px] whitespace-nowrap">{rec.section}</td>
                      <td className={`px-5 py-3.5 text-[13px] font-semibold whitespace-nowrap ${statusClass}`}>
                        {rec.status}
                      </td>
                      <td className="px-5 py-3.5 text-[14px] whitespace-nowrap">{rec.method}</td>
                      <td className="px-5 py-3.5 font-mono text-[13px] text-right tabular-nums whitespace-nowrap">
                        {rec.matchScore !== null ? (
                          <span className="text-success font-semibold">{rec.matchScore.toFixed(2)}</span>
                        ) : (
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardShell>
  );
};
