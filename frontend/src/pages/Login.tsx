import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import CubeLogo from '../components/CubeLogo';

const ROLE_HOME: Record<string, string> = {
  ID: '/my-tasks',
  GD: '/my-tasks',
  Leadership: '/dashboard',
  Admin: '/dashboard',
};

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { user } = await api.login(email, password);
      login(user);
      navigate(ROLE_HOME[user.role] ?? '/');
    } catch {
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="h-screen w-full flex flex-col md:flex-row bg-white overflow-hidden">
      {/* Left Panel: Login Form */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-6 lg:p-12 xl:p-16 overflow-y-auto h-full">
        <div className="w-full max-w-sm space-y-5 lg:space-y-6 animate-fade-in">
          {/* Logo & Header */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CubeLogo size={36} className="shrink-0" />
              <span className="text-xl lg:text-2xl font-bold text-gray-900 tracking-tight">ContentOps</span>
            </div>
            <h2 className="text-2xl lg:text-3xl font-extrabold text-gray-900 tracking-tight pt-3">Welcome Back</h2>
            <p className="text-xs lg:text-sm text-gray-500">Sign in to manage your learning content modules.</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Email address</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-xs lg:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder:text-gray-400 bg-gray-50/50"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="w-full border border-gray-200 rounded-xl pl-4 pr-10 py-2.5 text-xs lg:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder:text-gray-400 bg-gray-50/50"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center focus:outline-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg className="w-5 h-5 text-gray-400 hover:text-gray-600 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-gray-400 hover:text-gray-600 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 text-[11px] px-3 py-2 rounded-lg border border-red-100 flex items-center gap-2">
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-purple-600 text-white py-2.5 lg:py-3 rounded-xl font-semibold hover:bg-purple-700 active:scale-[0.98] transition-all shadow-lg shadow-purple-600/10 disabled:opacity-60 flex items-center justify-center gap-2 text-xs lg:text-sm"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Signing in...</span>
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Right Panel: Brand & Visual Showcase */}
      <div className="w-full md:w-1/2 bg-gradient-to-br from-purple-700 via-purple-800 to-navy-900 text-white p-6 lg:p-12 xl:p-16 flex flex-col justify-between relative overflow-hidden h-full">
        {/* Abstract Background Accents */}
        <div className="absolute -top-12 -right-12 w-60 h-60 rounded-full bg-purple-500/10 blur-3xl"></div>
        <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-navy-500/20 blur-3xl"></div>
        
        {/* Top Header */}
        <div className="z-10 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-200">
          Learning Content Suite
        </div>

        {/* Middle Content */}
        <div className="z-10 space-y-6 my-auto py-6">
          <div className="flex items-center gap-5">
            <CubeLogo size={76} className="shrink-0 animate-float" />
            <div className="text-left font-black tracking-tight leading-none text-white text-3xl lg:text-4xl uppercase font-sans border-l-2 border-white/20 pl-5">
              <div className="tracking-wide">Dream</div>
              <div className="text-purple-300 tracking-wide my-0.5">Dare</div>
              <div className="tracking-wide">Deliver</div>
            </div>
          </div>
          
          <p className="text-xs lg:text-sm text-purple-100 max-w-sm leading-relaxed">
            Simplify your operations and track module workflows. Easily manage task logs, team capacity, and module milestones in one smart tracking application.
          </p>

          {/* Interactive CSS Mock Dashboard */}
          <div className="glass-panel-dark rounded-2xl shadow-xl p-4 border border-white/10 w-full max-w-md">
            {/* Window Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-400"></div>
                <div className="w-2 h-2 rounded-full bg-yellow-400"></div>
                <div className="w-2 h-2 rounded-full bg-green-400"></div>
              </div>
              <div className="text-[9px] text-white/50 font-mono tracking-wider">contentops-dashboard</div>
              <div className="w-3"></div>
            </div>

            {/* Mock Dashboard Grid */}
            <div className="grid grid-cols-3 gap-2 mb-3">
              {/* Stat 1 */}
              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <span className="text-[9px] text-purple-200 block">Active Modules</span>
                <span className="text-base font-bold block mt-0.5">14</span>
                <span className="text-[8px] text-emerald-400 flex items-center gap-0.5 mt-0.5">
                  <span className="inline-block w-1 h-1 rounded-full bg-emerald-400 animate-pulse"></span>
                  On track
                </span>
              </div>
              {/* Stat 2 */}
              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <span className="text-[9px] text-purple-200 block">Logged Hours</span>
                <span className="text-base font-bold block mt-0.5">384 hrs</span>
                <span className="text-[8px] text-purple-300 block mt-0.5">This week</span>
              </div>
              {/* Stat 3 */}
              <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <span className="text-[9px] text-purple-200 block">Quality Score</span>
                <span className="text-base font-bold block mt-0.5">9.4/10</span>
                <span className="text-[8px] text-yellow-400 block mt-0.5">★ Top Rating</span>
              </div>
            </div>

            {/* Task Tracking Table / Graph Mock */}
            <div className="bg-white/5 rounded-xl p-2.5 border border-white/5 space-y-2">
              <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                <span className="text-[9px] font-bold tracking-wider text-white/80">Production Task Pipeline</span>
                <span className="text-[8px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded-full">Real-time</span>
              </div>
              
              <div className="space-y-1.5">
                {/* Task 1 */}
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1 h-1 rounded-full bg-emerald-400"></div>
                    <span className="text-white/80 truncate max-w-[120px] font-medium">Interactive Storyboard</span>
                  </div>
                  <span className="text-[9px] text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded-full font-bold">Completed</span>
                </div>
                {/* Task 2 */}
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1 h-1 rounded-full bg-amber-400"></div>
                    <span className="text-white/80 truncate max-w-[120px] font-medium">3D Character Animation</span>
                  </div>
                  <span className="text-[9px] text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded-full font-bold">In Review</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info: Modules */}
        <div className="z-10 border-t border-white/10 pt-4 flex flex-wrap justify-between items-center gap-3 text-[11px] text-purple-200">
          {/* <span>Module Suite:</span> */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
            <span className="hover:text-white transition">Modules</span>
            <span className="hover:text-white transition">Bandwidth</span>
            <span className="hover:text-white transition">Quality QA</span>
            <span className="hover:text-white transition">Analytics</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
