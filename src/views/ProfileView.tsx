import React, { useState } from 'react';
import { RotateCcw, Save, ScanFace, Trash2 } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';
import { DashboardShell } from '../components/DashboardShell';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    enrollments,
    updateProfile,
    deleteFaceData,
    resetDemoData,
    navigate,
  } = useFaceMark();

  const [name, setName] = useState(currentUser?.name ?? '');
  const [department, setDepartment] = useState(currentUser?.department ?? '');
  const [className, setClassName] = useState(currentUser?.className ?? '');
  const [saving, setSaving] = useState(false);

  if (!currentUser) return null;

  const enrollment = enrollments.find((e) => e.userId === currentUser.id);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name, department, className });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      title="Profile & Privacy"
      subtitle="Manage your account details and stored biometric vector descriptors"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 p-6 sm:p-7 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-5"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-light-primary/15 dark:bg-dark-secondary/15 text-light-primary dark:text-dark-secondary font-headline font-bold text-[20px] flex items-center justify-center shrink-0">
              {currentUser.avatarInitials}
            </div>
            <div>
              <h2 className="font-headline font-semibold text-[20px]">{currentUser.name}</h2>
              <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {currentUser.email} · {currentUser.role}
              </p>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold">Full Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] px-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold">Department</span>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="min-h-[44px] px-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold">Class / Section</span>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="min-h-[44px] px-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-[14px]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>

            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </form>

        <section className="lg:col-span-5 p-6 sm:p-7 rounded-3xl bg-light-surface-container-low/85 dark:bg-dark-surface-container/75 border border-light-outline-variant/60 dark:border-dark-outline-variant/50 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <ScanFace className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
            <h2 className="font-headline font-semibold text-[19px]">Biometric Data Controls</h2>
          </div>

          <p className="text-[14px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
            FaceMark stores only normalized 128-dimension numeric embeddings computed locally in your
            browser. Raw camera frames are never uploaded or saved.
          </p>

          <dl className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30 text-[13px]">
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Status</dt>
              <dd className="font-semibold capitalize">
                {currentUser.enrollmentStatus.replace('_', ' ')}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Vectors</dt>
              <dd className="font-mono tabular-nums">
                {enrollment ? `${enrollment.vectorCount} × ${enrollment.dimensions}-d` : 'None stored'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Consent Logged
              </dt>
              <dd className="font-mono tabular-nums">{enrollment?.consentTimestamp ?? '—'}</dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigate('enroll')}
              className="w-full min-h-[42px] px-4 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-[14px] font-semibold cursor-pointer"
            >
              {enrollment ? 'Update Face Descriptors' : 'Enroll Face Now'}
            </button>
            {enrollment && (
              <button
                type="button"
                onClick={() => deleteFaceData()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-[14px] font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Face Data</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
};
