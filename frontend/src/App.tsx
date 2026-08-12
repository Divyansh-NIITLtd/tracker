import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import MyTasks from './pages/MyTasks';
import Analytics from './pages/Analytics';
import Modules from './pages/Modules';
import Bandwidth from './pages/Bandwidth';
import QualityReview from './pages/QualityReview';
import TeamMetrics from './pages/TeamMetrics';


const ROLE_HOME: Record<string, string> = {
  ContentLead: '/modules',
  ID: '/my-tasks',
  GD: '/my-tasks',
  Leadership: '/dashboard',
  Admin: '/dashboard',
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({ children, allowedRoles }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && user.role !== 'Admin' && !allowedRoles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role] ?? '/login'} replace />;
  return <Layout>{children}</Layout>;
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={ROLE_HOME[user.role] ?? '/'} replace /> : <Login />} />

      {/* EXCEL SHEET CATEGORY ROUTES (LEADERSHIP ONLY) */}
      <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="dashboard" /></ProtectedRoute>} />
      <Route path="/client-dashboard" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="client_dashboard" /></ProtectedRoute>} />
      <Route path="/project-tracker" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="project_tracker" /></ProtectedRoute>} />
      <Route path="/individual-performance" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="individual_performance" /></ProtectedRoute>} />
      <Route path="/monthly-pl" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="monthly_pl" /></ProtectedRoute>} />
      <Route path="/team-cost" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="team_cost" /></ProtectedRoute>} />
      <Route path="/tool-cost" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="tool_cost" /></ProtectedRoute>} />
      <Route path="/access-control" element={<ProtectedRoute allowedRoles={['Leadership']}><Analytics defaultTab="access_control" /></ProtectedRoute>} />

      {/* SDM VIEWS (FORMERLY CONTENT LEAD) */}
      <Route path="/modules" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><Modules /></ProtectedRoute>} />
      <Route path="/bandwidth" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><Bandwidth /></ProtectedRoute>} />
      <Route path="/quality" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><QualityReview /></ProtectedRoute>} />
      <Route path="/metrics" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><TeamMetrics /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><Analytics /></ProtectedRoute>} />
      <Route path="/access-control-vendor" element={<ProtectedRoute allowedRoles={['ContentLead', 'Leadership']}><Analytics defaultTab="access_control" vendorOnly={true} /></ProtectedRoute>} />


      {/* TEAM WORKSPACE ROUTES */}
      <Route path="/my-tasks" element={<ProtectedRoute allowedRoles={['ID', 'GD']}><MyTasks defaultTab="tasks" /></ProtectedRoute>} />
      <Route path="/my-submissions" element={<ProtectedRoute allowedRoles={['ID', 'GD']}><MyTasks defaultTab="submissions" /></ProtectedRoute>} />
      <Route path="/my-calendar" element={<ProtectedRoute allowedRoles={['ID', 'GD']}><MyTasks defaultTab="calendar" /></ProtectedRoute>} />
      <Route path="/my-time-logs" element={<ProtectedRoute allowedRoles={['ID', 'GD']}><MyTasks defaultTab="timelogs" /></ProtectedRoute>} />

      <Route path="*" element={user ? <Navigate to={ROLE_HOME[user.role] ?? '/login'} replace /> : <Navigate to="/login" replace />} />
    </Routes>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </AuthProvider>
);

export default App;