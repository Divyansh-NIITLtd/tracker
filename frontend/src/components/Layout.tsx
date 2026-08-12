import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TimeLogModal from './TimeLogModal';
import CubeLogo from './CubeLogo';
import NotificationDropdown from './NotificationDropdown';


const ROLE_BADGE: Record<string, string> = {
  ContentLead: 'bg-purple-500/10 text-purple-600 border border-purple-200',
  ID: 'bg-blue-500/10 text-blue-600 border border-blue-200',
  GD: 'bg-emerald-500/10 text-emerald-600 border border-emerald-200',
  Leadership: 'bg-amber-500/10 text-amber-600 border border-amber-200',
  Admin: 'bg-rose-500/10 text-rose-600 border border-rose-200',
};

const ROLE_LABEL: Record<string, string> = {
  ContentLead: 'SDM',
  ID: 'Instructional Designer',
  GD: 'Graphic Designer',
  Leadership: 'Leadership / SDM',
  Admin: 'Admin',
};

const ADMIN_NAV = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    to: '/client-dashboard',
    label: 'Client Dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    to: '/project-tracker',
    label: 'Project Tracker',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
  },
  {
    to: '/individual-performance',
    label: 'Individual Performance',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.333 0 4 .667 4 2v1H5v-1c0-1.333 2.667-2 4-2z" />
      </svg>
    ),
  },
  {
    to: '/monthly-pl',
    label: 'Monthly P&L',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 11h.01M12 7h.01M9 10h.01M15 10h.01M15 7h.01M15 14h.01M12 14h.01M5 19V5a2 2 0 012-2h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    to: '/team-cost',
    label: 'Team Cost',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    to: '/tool-cost',
    label: 'Tool Cost',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    to: '/access-control',
    label: 'Access Control',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

const CONTENT_LEAD_NAV = [
  {
    to: '/analytics',
    label: 'Analytics Dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    to: '/modules',
    label: 'Projects',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
  },
  {
    to: '/bandwidth',
    label: 'Team Bandwidth',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
  },
  {
    to: '/quality',
    label: 'Quality Review',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    to: '/metrics',
    label: 'Team Metrics',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
      </svg>
    ),
  },
  {
    to: '/access-control-vendor',
    label: 'Vendor Setup',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
];
const NAV: Record<string, { to: string; label: string; icon: React.ReactNode }[]> = {
  Leadership: ADMIN_NAV,
  ContentLead: CONTENT_LEAD_NAV,
  ID: [
    {
      to: '/my-tasks',
      label: 'My Daily Tasks',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      to: '/my-submissions',
      label: 'My Submissions',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      ),
    },
    {
      to: '/my-calendar',
      label: 'My Calendar',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      to: '/my-time-logs',
      label: 'My Previous Logs',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14h6m-6 4h6m-6-8h6" />
        </svg>
      ),
    },
  ],
  GD: [
    {
      to: '/my-tasks',
      label: 'My Daily Tasks',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      to: '/my-submissions',
      label: 'My Submissions',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      ),
    },
    {
      to: '/my-calendar',
      label: 'My Calendar',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      to: '/my-time-logs',
      label: 'My Previous Logs',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14h6m-6 4h6m-6-8h6" />
        </svg>
      ),
    },
  ],
};

const ADMIN_WORKSPACE_NAV = [
  {
    to: '/my-tasks',
    label: 'My Daily Tasks',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  },
  {
    to: '/my-submissions',
    label: 'My Submissions',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
    ),
  },
  {
    to: '/my-calendar',
    label: 'My Calendar',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    to: '/my-time-logs',
    label: 'My Previous Logs',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14h6m-6 4h6m-6-8h6" />
      </svg>
    ),
  },
];

const PAGE_INFO: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Portfolio Dashboard', subtitle: 'Consolidated financial and operational overview' },
  '/client-dashboard': { title: 'Client Dashboard', subtitle: 'Revenue, cost, and profitability performance per client' },
  '/project-tracker': { title: 'Project Tracker', subtitle: 'Comprehensive real-time project metrics and delivery status' },
  '/individual-performance': { title: 'Individual Performance', subtitle: 'Individual designer productivity and quality scorecard' },
  '/monthly-pl': { title: 'Monthly P&L', subtitle: 'Consolidated monthly profit and loss statements' },
  '/team-cost': { title: 'Team Cost', subtitle: 'Salary CTC, hourly cost, and billing attribution' },
  '/tool-cost': { title: 'Tool Cost', subtitle: 'Software license counts, monthly and annual expenses' },
  '/access-control': { title: 'Access Control', subtitle: 'Configure and add custom team members and vendor costs' },
  '/modules': { title: 'Project Modules', subtitle: 'Manage course structures, syllabus definitions, and task drafts' },
  '/bandwidth': { title: 'Team Bandwidth Planner', subtitle: 'Visual allocation calendar and leave schedules' },
  '/quality': { title: 'Quality Assurance Reviews', subtitle: 'Audit submitted artifacts and award scores' },
  '/metrics': { title: 'Team Workload Metrics', subtitle: 'Review task estimates, logged times, and overrun requests' },
  '/analytics': { title: 'SDM Analytics Dashboard', subtitle: 'Portfolio financials and operational metrics' },
  '/access-control-vendor': { title: 'Vendor Access Control', subtitle: 'Configure and add vendor costs' },
  '/my-tasks': { title: 'My Workspace', subtitle: 'Manage your assigned tasks and log your daily work' },
  '/my-submissions': { title: 'My Submissions & Reviews', subtitle: 'Submit completed work for QA review and track score history' },
  '/my-calendar': { title: 'My Work Calendar', subtitle: 'Visual weekly and monthly schedule of your deliverables' },
  '/my-time-logs': { title: 'My Previous Logs', subtitle: 'View, filter, and export your logged project and ad-hoc hours' },
};

const SDM_ROUTES = ['/modules', '/analytics', '/bandwidth', '/quality', '/metrics', '/access-control-vendor'];
const LEADERSHIP_ROUTES = ['/dashboard', '/client-dashboard', '/project-tracker', '/individual-performance', '/monthly-pl', '/team-cost', '/tool-cost', '/access-control'];

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showLogModal, setShowLogModal] = useState(false);

  const isSdmRoute = SDM_ROUTES.includes(location.pathname);
  const isLeadershipUser = user?.role === 'Leadership' || user?.role === 'Admin';

  const [activeViewMode, setActiveViewMode] = useState<'leadership' | 'sdm'>(() =>
    isSdmRoute ? 'sdm' : 'leadership'
  );

  React.useEffect(() => {
    if (isSdmRoute) {
      setActiveViewMode('sdm');
    } else if (LEADERSHIP_ROUTES.includes(location.pathname)) {
      setActiveViewMode('leadership');
    }
  }, [location.pathname, isSdmRoute]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  const navItems = user ? (NAV[user.role] ?? []) : [];
  const isTeamMember = user?.role === 'ID' || user?.role === 'GD';

  const pageInfo = PAGE_INFO[location.pathname] || { title: 'Dashboard', subtitle: 'ContentOps Production Tracker' };

  return (
    <div className="flex h-screen bg-gray-50/50">
      {/* Sidebar - Styled with Corporate Navy Background */}
      <aside className="w-64 bg-navy-900 text-white flex flex-col z-20 shadow-xl border-r border-navy-950">
        {/* Brand Logo */}
        <div className="px-6 py-6 border-b border-white/10 flex items-center gap-2.5">
          <CubeLogo size={32} className="shrink-0 animate-float" />
          <div>
            <span className="text-xl font-bold tracking-tight text-white block">
              Content<span className="text-purple-400">Ops</span>
            </span>
            <span className="text-[9px] text-purple-300 uppercase tracking-widest font-semibold block -mt-0.5">
              Production tracker
            </span>
          </div>
        </div>

        {/* View Mode Switcher for Leadership / Admin */}
        {isLeadershipUser && (
          <div className="px-3 pt-4 pb-2 border-b border-white/10">
            <p className="text-[10px] font-bold text-navy-400 uppercase tracking-wider px-1 mb-2">Switch View Mode</p>
            <div className="bg-navy-950 p-1 rounded-xl border border-white/10 flex items-center gap-1">
              <button
                onClick={() => {
                  setActiveViewMode('leadership');
                  if (isSdmRoute) navigate('/dashboard');
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                  activeViewMode === 'leadership'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-md'
                    : 'text-navy-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <span>👑</span> Leadership
              </button>
              <button
                onClick={() => {
                  setActiveViewMode('sdm');
                  if (!isSdmRoute) navigate('/modules');
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                  activeViewMode === 'sdm'
                    ? 'bg-purple-600/30 text-purple-300 border border-purple-500/30 shadow-md'
                    : 'text-navy-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <span>💼</span> SDM View
              </button>
            </div>
          </div>
        )}

        {/* Navigation links */}
        <nav className="flex-1 py-6 px-3 space-y-4 overflow-y-auto">
          {user?.role === 'Admin' ? (
            <>
              <div>
                <span className="px-4 text-[10px] font-bold text-navy-400 uppercase tracking-wider block mb-2">Leadership</span>
                <div className="space-y-1">
                  {ADMIN_NAV.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 sidebar-link ${
                          isActive
                            ? 'bg-purple-600/90 text-white shadow-lg shadow-purple-600/20 active'
                            : 'text-navy-300 hover:text-white hover:bg-white/5'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div>
                <span className="px-4 text-[10px] font-bold text-navy-400 uppercase tracking-wider block mb-2">SDM Operations</span>
                <div className="space-y-1">
                  {CONTENT_LEAD_NAV.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 sidebar-link ${
                          isActive
                            ? 'bg-purple-600/90 text-white shadow-lg shadow-purple-600/20 active'
                            : 'text-navy-300 hover:text-white hover:bg-white/5'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div>
                <span className="px-4 text-[10px] font-bold text-navy-400 uppercase tracking-wider block mb-2">My Workspace</span>
                <div className="space-y-1">
                  {ADMIN_WORKSPACE_NAV.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 sidebar-link ${
                          isActive
                            ? 'bg-purple-600/90 text-white shadow-lg shadow-purple-600/20 active'
                            : 'text-navy-300 hover:text-white hover:bg-white/5'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            </>
          ) : user?.role === 'Leadership' ? (
            activeViewMode === 'leadership' ? (
              <div>
                <span className="px-4 text-[10px] font-bold text-navy-400 uppercase tracking-wider block mb-2">Leadership View</span>
                <div className="space-y-1">
                  {ADMIN_NAV.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 sidebar-link ${
                          isActive
                            ? 'bg-amber-500/90 text-white shadow-lg shadow-amber-500/20 active'
                            : 'text-navy-300 hover:text-white hover:bg-white/5'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <span className="px-4 text-[10px] font-bold text-navy-400 uppercase tracking-wider block mb-2">SDM Operations View</span>
                <div className="space-y-1">
                  {CONTENT_LEAD_NAV.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 sidebar-link ${
                          isActive
                            ? 'bg-purple-600/90 text-white shadow-lg shadow-purple-600/20 active'
                            : 'text-navy-300 hover:text-white hover:bg-white/5'
                        }`
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            )
          ) : (
            navItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-250 sidebar-link ${
                    isActive
                      ? 'bg-purple-600/90 text-white shadow-lg shadow-purple-600/20 active'
                      : 'text-navy-300 hover:text-white hover:bg-white/5'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))
          )}
        </nav>

        {/* User Card at bottom of sidebar */}
        {user && (
          <div className="p-4 border-t border-white/10 bg-navy-950/40">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center font-bold text-sm text-purple-300">
                  {user.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[10px] text-purple-300 truncate font-mono uppercase tracking-wide">
                    {ROLE_LABEL[user.role] ?? user.role}
                  </p>
                </div>
              </div>

            </div>
          </div>
        )}
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top nav */}
        <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between z-10 shadow-sm shadow-gray-100/40">
          <div className="flex flex-col">
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">{pageInfo.title}</h1>
            <p className="text-xs text-gray-500 mt-0.5">{pageInfo.subtitle}</p>
          </div>
          
          <div className="flex items-center gap-4">


            {isTeamMember && (
              <button
                onClick={() => setShowLogModal(true)}
                className="bg-purple-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-purple-700 transition duration-150 active:scale-95 shadow-md shadow-purple-600/10 flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Log Meeting / Ad-Hoc
              </button>
            )}
            
            {user && (
              <div className="flex items-center gap-3">
                <NotificationDropdown />
                <button
                  onClick={handleLogout}
                  className="text-xs font-bold text-gray-500 hover:text-red-600 border border-gray-200 px-3.5 py-2.5 rounded-xl hover:bg-red-50 hover:border-red-200 transition duration-150 flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Log out
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Content Area with smooth fade-in animation */}
        <main className="flex-1 overflow-auto p-6 bg-gray-50/30">
          <div className="max-w-7xl mx-auto animate-slide-up">
            {children}
          </div>
        </main>
      </div>

      {showLogModal && <TimeLogModal onClose={() => setShowLogModal(false)} />}
    </div>
  );
};

export default Layout;
