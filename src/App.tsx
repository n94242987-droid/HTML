/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastContainer } from './components/ToastContainer';
import { FaceMarkProvider, useFaceMark } from './store/FaceMarkContext';
import { AdminDashboardView } from './views/AdminDashboardView';
import { FaceEnrollmentView } from './views/FaceEnrollmentView';
import { HistoryAnalyticsView } from './views/HistoryAnalyticsView';
import { LandingView } from './views/LandingView';
import { LiveScanView } from './views/LiveScanView';
import { LoginView } from './views/LoginView';
import { ProfileView } from './views/ProfileView';
import { RegisterView } from './views/RegisterView';
import { SessionsClassesView } from './views/SessionsClassesView';
import { StudentDashboardView } from './views/StudentDashboardView';
import { TeacherDashboardView } from './views/TeacherDashboardView';

const FaceMarkRouter: React.FC = () => {
  const { route, currentUser } = useFaceMark();

  if (route === 'landing') return <LandingView />;
  if (route === 'login') return <LoginView />;
  if (route === 'register') return <RegisterView />;

  if (!currentUser) return <LoginView />;

  switch (route) {
    case 'enroll':
      return <FaceEnrollmentView />;
    case 'scan':
      return <LiveScanView />;
    case 'sessions':
      return <SessionsClassesView />;
    case 'history':
    case 'analytics':
      return <HistoryAnalyticsView />;
    case 'profile':
      return <ProfileView />;
    case 'dashboard':
    default:
      if (currentUser.role === 'admin') return <AdminDashboardView />;
      if (currentUser.role === 'teacher') return <TeacherDashboardView />;
      return <StudentDashboardView />;
  }
};

export default function App() {
  return (
    <ErrorBoundary>
      <FaceMarkProvider>
        <FaceMarkRouter />
        <OfflineIndicator />
        <ToastContainer />
      </FaceMarkProvider>
    </ErrorBoundary>
  );
}
