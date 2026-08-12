import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Task, TimeLog, User } from '../types';

const today = new Date();
const startOfWeek = new Date(today);
startOfWeek.setDate(today.getDate() - today.getDay());
const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

function isThisWeek(dateStr: string) { return new Date(dateStr) >= startOfWeek; }
function isThisMonth(dateStr: string) { return new Date(dateStr) >= startOfMonth; }

const TeamMetrics: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [nameFilter, setNameFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [timeFilterType, setTimeFilterType] = useState('All');
  const [timeFilterValue, setTimeFilterValue] = useState('All');

  useEffect(() => {
    Promise.all([api.getUsers(), api.getTasks(), api.getTimeLogs()]).then(([u, t, l]) => {
      setUsers(u.filter(x => ['ID', 'GD'].includes(x.role)));
      setTasks(t);
      setTimeLogs(l);
    });
  }, []);

  const generateWeeks = () => {
    const weeks = [];
    const curr = new Date();
    curr.setHours(0, 0, 0, 0);
    curr.setDate(curr.getDate() - curr.getDay()); // Sunday
    for (let i = 0; i < 52; i++) {
      const end = new Date(curr);
      end.setDate(end.getDate() + 6);
      const startStr = curr.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const val = curr.toISOString().split('T')[0];
      weeks.push({ label: i === 0 ? 'This Week' : i === 1 ? 'Last Week' : `${startStr} - ${endStr}`, value: val });
      curr.setDate(curr.getDate() - 7);
    }
    return weeks;
  };

  const timeValueOptions = {
    Weekly: generateWeeks(),
    Monthly: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => ({ label: m, value: m })),
    Quarterly: ['Q1', 'Q2', 'Q3', 'Q4'].map(q => ({ label: q, value: q })),
    Yearly: ['2025', '2026', '2027'].map(y => ({ label: y, value: y }))
  };

  const filterByTime = (dateStr: string | undefined) => {
    if (timeFilterType === 'All' || timeFilterValue === 'All' || !dateStr) return true;
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return false;
    
    if (timeFilterType === 'Yearly') {
      return date.getFullYear().toString() === timeFilterValue;
    }
    if (timeFilterType === 'Monthly') {
      return timeValueOptions.Monthly[date.getMonth()].value === timeFilterValue;
    }
    if (timeFilterType === 'Quarterly') {
      const q = Math.floor(date.getMonth() / 3) + 1;
      return `Q${q}` === timeFilterValue;
    }
    if (timeFilterType === 'Weekly') {
      const start = new Date(timeFilterValue);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return date >= start && date <= end;
    }
    return true;
  };

  const getMetrics = (userId: string) => {
    let userTasks = tasks.filter(t => t.assignedUserId === userId);
    let allEntries = timeLogs.filter(l => l.userId === userId).flatMap(l => l.entries.map(e => ({ ...e, date: l.date })));

    if (timeFilterType !== 'All' && timeFilterValue !== 'All') {
      userTasks = userTasks.filter(t => filterByTime(t.completedAt || t.dueDate));
      allEntries = allEntries.filter(e => filterByTime(e.date));
    }

    const doneTasks = userTasks.filter(t => t.status === 'Done');

    const weekDone = doneTasks.length ? doneTasks.filter(t => t.completedAt && isThisWeek(t.completedAt)).length : 0;
    const monthDone = doneTasks.length ? doneTasks.filter(t => t.completedAt && isThisMonth(t.completedAt)).length : 0;

    const scores = doneTasks.filter(t => t.qualityScore != null).map(t => t.qualityScore as number);
    const avgQuality = scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : 0;

    let totalLogged = userTasks.reduce((s, t) => {
      return s + allEntries.filter(e => e.taskId === t.id).reduce((a, e) => a + e.hours, 0);
    }, 0);

    let totalEstimated = userTasks.reduce((s, t) => s + t.estimatedHours, 0);
    const logRatio = totalEstimated ? +(totalLogged / totalEstimated).toFixed(2) : null;

    const onTime = doneTasks.filter(t => t.completedAt && t.dueDate && t.completedAt.slice(0, 10) <= t.dueDate).length;
    const onTimeRate = doneTasks.length > 0 ? Math.round((onTime / doneTasks.length) * 100) : null;
    let totalReworks = userTasks.reduce((s, t) => s + (t.reworkCount ?? 0), 0);

    return { doneCount: doneTasks.length, weekDone, monthDone, avgQuality, logRatio, onTimeRate, totalLogged, totalEstimated, totalReworks };
  };

  const ScoreDot: React.FC<{ value: number | null; max?: number }> = ({ value, max = 10 }) => {
    if (value === null) return <span className="text-gray-300">—</span>;
    const pct = (value / max) * 100;
    const color = pct >= 80 ? 'text-green-600' : pct >= 60 ? 'text-amber-600' : 'text-red-600';
    return <span className={`font-semibold ${color}`}>{value}</span>;
  };

  const sortedNames = [...new Set(users.map(u => u.name))].sort((a, b) => a.localeCompare(b));

  const filteredUsers = users.filter(u => {
    if (roleFilter !== 'All' && u.role !== roleFilter) return false;
    if (nameFilter !== 'All' && u.name !== nameFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 bg-purple-900 text-white p-4 rounded-xl shadow-md border border-purple-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <select
              value={nameFilter}
              onChange={e => setNameFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-purple-800 text-white min-w-[200px] outline-none"
            >
              <option value="All">All Team Members</option>
              {sortedNames.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-purple-800 text-white outline-none"
            >
              <option value="All">All Roles</option>
              <option value="ID">Instructional Designer</option>
              <option value="GD">Graphic Designer</option>
            </select>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex bg-white/10 p-1 rounded-lg">
              {(['All', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => { setTimeFilterType(t); setTimeFilterValue('All'); }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition ${timeFilterType === t ? 'bg-white text-purple-900 shadow-sm' : 'text-purple-100 hover:text-white hover:bg-white/5'}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {timeFilterType !== 'All' && (
              <select
                value={timeFilterValue}
                onChange={e => setTimeFilterValue(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-white/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-purple-800 text-white min-w-[150px] outline-none"
              >
                <option value="All">Select...</option>
                {timeValueOptions[timeFilterType as keyof typeof timeValueOptions].map(v => (
                  <option key={v.value} value={v.value}>{v.label}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredUsers.map(user => {
          const m = getMetrics(user.id);
          return (
            <div key={user.id} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-semibold text-gray-800">{user.name}</h2>
                  <p className="text-xs text-gray-400">{user.role === 'ID' ? 'Instructional Designer' : 'Graphic Designer'} · {user.hoursPerWeek}hrs/week</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-1">{timeFilterType !== 'All' && timeFilterValue !== 'All' ? `Tasks Done (${timeFilterValue})` : 'Tasks Done'}</p>
                  <p className="font-bold text-gray-800 text-lg">
                    {timeFilterType !== 'All' && timeFilterValue !== 'All' ? m.doneCount : m.weekDone}
                    {timeFilterType === 'All' && <span className="text-xs text-gray-400 font-normal"> this wk</span>}
                  </p>
                  {timeFilterType === 'All' && <p className="text-xs text-gray-500">{m.monthDone} this month</p>}
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-1">Avg Quality</p>
                  <p className="text-lg"><ScoreDot value={m.avgQuality} /><span className="text-xs text-gray-400 font-normal">/10</span></p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-1">Rework Instances</p>
                  <p className={`text-lg font-bold ${m.totalReworks > 0 ? 'text-red-600' : 'text-gray-800'}`}>{m.totalReworks}</p>
                  <p className="text-[10px] text-gray-400">Total rework iterations</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-1">Hours Logged / Est</p>
                  <p className="font-bold text-gray-800 text-lg">
                    {m.logRatio !== null ? m.logRatio : '—'}
                  </p>
                  <p className="text-xs text-gray-500">{m.totalLogged}h logged of {m.totalEstimated}h</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-1">On-Time Rate</p>
                  <p className={`text-lg font-bold ${m.onTimeRate === null ? 'text-gray-300' : m.onTimeRate >= 80 ? 'text-green-600' : m.onTimeRate >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                    {m.onTimeRate !== null ? `${m.onTimeRate}%` : '—'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TeamMetrics;
