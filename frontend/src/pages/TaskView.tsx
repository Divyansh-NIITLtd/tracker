import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';
import { api } from '../api';
import { Module, Task, User, Submission, TimeLog } from '../types';

const STATUS_BADGE: Record<string, string> = {
  Draft: 'bg-gray-100 text-gray-600 border border-gray-200',
  Active: 'bg-blue-50 text-blue-700 border border-blue-100',
  'On Hold': 'bg-amber-50 text-amber-700 border border-amber-100',
  Closed: 'bg-green-50 text-green-700 border border-green-100',
};

const STATUS_COLOR: Record<string, string> = {
  'On Track': 'bg-green-100 text-green-700 border border-green-200',
  'At Risk': 'bg-amber-100 text-amber-700 border border-amber-200',
  'Delayed': 'bg-red-100 text-red-700 border border-red-200',
  'Completed': 'bg-blue-100 text-blue-700 border border-blue-200',
  'Active': 'bg-purple-100 text-purple-700 border border-purple-200',
  'Planning': 'bg-gray-100 text-gray-600 border border-gray-200',
};

const todayStr = new Date().toISOString().slice(0, 10);

function getModuleProgressStatus(module: Module, tasks: Task[]): string {
  if (!module.confirmed) return 'Planning';
  const total = tasks.length;
  if (!total) return 'Active';
  const done = tasks.filter(t => t.status === 'Done').length;
  const pctComplete = Math.round((done / total) * 100);
  const start = new Date(module.startDate).getTime();
  const end = new Date(module.endDate).getTime();
  const now = Date.now();
  const timeElapsed = Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
  if (pctComplete >= 100) return 'Completed';
  if (pctComplete >= timeElapsed - 10) return 'On Track';
  if (pctComplete >= timeElapsed - 25) return 'At Risk';
  return 'Delayed';
}

const ProgressBar: React.FC<{ value: number; color?: string }> = ({ value, color = 'bg-purple-500' }) => (
  <div className="flex items-center gap-2 w-full">
    <div className="flex-1 bg-gray-100 rounded-full h-2">
      <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
    <span className="text-xs text-gray-500 w-8 text-right font-medium">{value}%</span>
  </div>
);

// ─── Modal / Popup displaying module status detail ────────────────────────────
interface ModuleDetailsViewProps {
  module: Module;
  tasks: Task[];
  users: User[];
  submissions: Submission[];
  timeLogs: TimeLog[];
  onClose: () => void;
}

const ModuleDetailsView: React.FC<ModuleDetailsViewProps> = ({
  module,
  tasks,
  users,
  submissions,
  timeLogs,
  onClose
}) => {
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'Done').length;
  const pctComplete = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const dynamicStatus = getModuleProgressStatus(module, tasks);

  const totalEstHrs = tasks.reduce((s, t) => s + t.estimatedHours, 0);
  const totalLoggedHrs = tasks.reduce((s, t) => {
    const taskLogs = timeLogs.flatMap(l => l.entries).filter(e => e.taskId === t.id);
    return s + taskLogs.reduce((a, e) => a + e.hours, 0);
  }, 0);

  // Group by deliverable
  const groupedDelivs = tasks.reduce<Record<string, { done: number; total: number }>>((acc, t) => {
    if (!acc[t.deliverable]) acc[t.deliverable] = { done: 0, total: 0 };
    acc[t.deliverable].total++;
    if (t.status === 'Done') acc[t.deliverable].done++;
    return acc;
  }, {});

  const chartData = [{ name: module.name, Planned: totalEstHrs, Logged: totalLoggedHrs }];

  // Helper to safely add days
  const addDaysToDate = (dateStr: string, days: number) => {
    try {
      const d = new Date(dateStr);
      d.setDate(d.getDate() + days);
      return d.toISOString().split('T')[0];
    } catch {
      return dateStr;
    }
  };

  // Task Kanban categorizations
  const overdueTasks = tasks.filter(t => t.status !== 'Done' && t.dueDate < todayStr);
  const pendingTasks = tasks.filter(t => t.status === 'To Do' && t.dueDate >= todayStr);
  const inProgressTasks = tasks.filter(t => t.status === 'In Progress' && t.dueDate >= todayStr);
  const qrTasks = tasks.filter(t => {
    const sub = submissions.find(s => s.taskId === t.id);
    return (sub?.qaStatus === 'Pending' || sub?.qaStatus === 'In Review') && t.dueDate >= todayStr;
  });

  const kanbanPending = pendingTasks.map(t => ({
    id: t.id,
    title: t.subDeliverable,
    deliverable: t.deliverable,
    assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
    hours: `${t.estimatedHours}h`,
    dueDate: t.dueDate,
    isDummy: false
  }));

  const kanbanInProgress = inProgressTasks.map(t => {
    const logged = timeLogs.reduce((acc, log) => {
      const entry = log.entries?.find(e => e.taskId === t.id);
      return acc + (entry ? entry.hours : 0);
    }, 0);
    return {
      id: t.id,
      title: t.subDeliverable,
      deliverable: t.deliverable,
      assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
      hours: `${t.estimatedHours}h`,
      loggedHours: logged,
      dueDate: t.dueDate,
      isDummy: false
    };
  });

  const kanbanQr = qrTasks.map(t => {
    const logged = timeLogs.reduce((acc, log) => {
      const entry = log.entries?.find(e => e.taskId === t.id);
      return acc + (entry ? entry.hours : 0);
    }, 0);
    return {
      id: t.id,
      title: t.subDeliverable,
      deliverable: t.deliverable,
      assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
      hours: `${t.estimatedHours}h`,
      loggedHours: logged,
      dueDate: t.dueDate,
      isDummy: false
    };
  });

  const kanbanOverdue = overdueTasks.map(t => {
    const logged = timeLogs.reduce((acc, log) => {
      const entry = log.entries?.find(e => e.taskId === t.id);
      return acc + (entry ? entry.hours : 0);
    }, 0);
    return {
      id: t.id,
      title: t.subDeliverable,
      deliverable: t.deliverable,
      assigned: users.find(u => u.id === t.assignedUserId)?.name ?? t.assignedUserId,
      hours: `${t.estimatedHours}h`,
      loggedHours: logged,
      dueDate: t.dueDate,
      isDummy: false
    };
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Inline Header Card */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={onClose} 
            className="text-gray-500 hover:text-purple-600 hover:bg-purple-50 px-3 py-2 rounded-xl transition flex items-center gap-1.5 text-xs font-semibold"
            title="Back to Overall View"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back
          </button>
          <div className="h-8 w-px bg-gray-200" />
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-gray-800">{module.name}</h2>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${STATUS_BADGE[module.status] ?? 'bg-white/10 text-white'}`}>
                {module.status}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">Client: {module.client}</p>
          </div>
        </div>
      </div>

      {/* Metrics Section */}
      <div className="space-y-6">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Progress Overview Card */}
            <div className="bg-white rounded-xl border border-purple-100/50 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-800">Progress Overview</h3>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${STATUS_COLOR[dynamicStatus] ?? 'bg-gray-100 text-gray-600'}`}>
                  {dynamicStatus}
                </span>
              </div>
              
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Tasks Complete</span>
                    <span className="font-bold text-gray-800">{doneTasks} / {totalTasks}</span>
                  </div>
                  <ProgressBar value={pctComplete} color="bg-green-500" />
                </div>
                
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-50">
                  <div>
                    <p className="text-[10px] text-gray-400">Planned Effort</p>
                    <p className="font-semibold text-gray-700">{totalEstHrs} hrs</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400">Logged Effort</p>
                    <p className="font-semibold text-gray-700">{totalLoggedHrs} hrs</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Card */}
            <div className="bg-white rounded-xl border border-purple-100/50 p-4 shadow-sm flex flex-col justify-between">
              <h3 className="font-semibold text-gray-800 mb-2">Planned vs Logged Hours</h3>
              <div className="h-28 flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 10, top: 10, bottom: 5 }}>
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={0} tick={false} />
                    <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="Planned" fill="#e9d5ff" radius={[0, 4, 4, 0]} barSize={12} />
                    <Bar dataKey="Logged" fill="#7c3aed" radius={[0, 4, 4, 0]} barSize={12} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Deliverables Breakdown Card */}
            <div className="bg-white rounded-xl border border-purple-100/50 p-4 shadow-sm space-y-3 max-h-[160px] overflow-y-auto">
              <h3 className="font-semibold text-gray-800">Breakdown by Deliverable</h3>
              <div className="space-y-2">
                {Object.keys(groupedDelivs).length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No deliverables assigned yet.</p>
                ) : (
                  Object.entries(groupedDelivs).map(([deliv, { done: d, total: tot }]) => (
                    <div key={deliv} className="flex flex-col gap-0.5">
                      <div className="flex justify-between text-xs text-gray-600">
                        <span className="truncate max-w-[150px] font-medium">{deliv}</span>
                        <span className="text-gray-400">{d}/{tot}</span>
                      </div>
                      <ProgressBar value={tot ? Math.round((d / tot) * 100) : 0} color="bg-purple-600" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Kanban Board - Task View */}
          <div className="border-t border-purple-100/50 pt-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Planned */}
              <div className="bg-gray-50/50 p-2.5 rounded-xl border border-gray-100 min-w-[280px] flex-1 flex flex-col h-full max-h-full">
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="font-semibold text-xs text-gray-700">Planned</span>
                  <span className="bg-gray-200/70 text-gray-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanPending.length}</span>
                </div>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                  {kanbanPending.map(c => (
                    <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-purple-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                        {c.isDummy && <span className="bg-purple-50 text-[8px] px-1 py-0.2 rounded border border-purple-100 text-purple-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400">
                        <span>{c.assigned}</span>
                        <span className="font-medium text-purple-600">{c.hours}</span>
                      </div>
                      <div className="text-[9px] text-gray-400 text-right pt-0.5 border-t border-gray-50">
                        Due: {c.dueDate}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* In Progress */}
              <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                  <span className="font-semibold text-xs text-amber-700">In Progress</span>
                  <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanInProgress.length}</span>
                </div>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                  {kanbanInProgress.map(c => (
                    <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-amber-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                        {c.isDummy && <span className="bg-amber-50 text-[8px] px-1 py-0.2 rounded border border-amber-100 text-amber-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400">
                        <span>{c.assigned}</span>
                        <span className="font-medium text-amber-600">{c.hours}</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                        <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                        <span>Due: {c.dueDate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* QR */}
              <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                  <span className="font-semibold text-xs text-blue-700">QR</span>
                  <span className="bg-blue-100 text-blue-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanQr.length}</span>
                </div>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                  {kanbanQr.map(c => (
                    <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-blue-400 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                        {c.isDummy && <span className="bg-blue-50 text-[8px] px-1 py-0.2 rounded border border-blue-100 text-blue-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400">
                        <span>{c.assigned}</span>
                        <span className="font-medium text-blue-600">{c.hours}</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                        <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                        <span>Due: {c.dueDate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overdue Tasks */}
              <div className="bg-gray-50/60 rounded-xl p-3 border border-gray-200/40 flex flex-col space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 mb-1">
                  <span className="font-semibold text-xs text-red-700">Overdue Tasks</span>
                  <span className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0.5 rounded font-bold">{kanbanOverdue.length}</span>
                </div>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                  {kanbanOverdue.map(c => (
                    <div key={c.id} className="bg-white rounded-lg p-2.5 border-l-4 border-l-red-500 border border-gray-200/60 shadow-sm hover:shadow transition flex flex-col space-y-1.5">
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-[11px] text-gray-800 line-clamp-2 leading-tight">{c.title}</span>
                        {c.isDummy && <span className="bg-red-50 text-[8px] px-1 py-0.2 rounded border border-red-100 text-red-600 font-semibold uppercase flex-shrink-0">Mock</span>}
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400">
                        <span>{c.assigned}</span>
                        <span className="font-medium text-red-600">{c.hours}</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 pt-0.5 border-t border-gray-50">
                        <span className="font-bold text-purple-700">Logged: {c.loggedHours}h</span>
                        <span>Due: {c.dueDate}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
  );
};

// ─── Main TaskView Page Component ──────────────────────────────────────────────
const TaskView: React.FC = () => {
  const [modules, setModules] = useState<Module[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected module for modal popup details
  const [selectedModule, setSelectedModule] = useState<Module | null>(null);
  const [clientFilter, setClientFilter] = useState<string>('');
  const [moduleFilter, setModuleFilter] = useState<string>('');

  const loadData = async () => {
    try {
      const [p, t, u, s, logs] = await Promise.all([
        api.getModules(),
        api.getTasks(),
        api.getUsers(),
        api.getSubmissions(),
        api.getTimeLogs(),
      ]);
      setModules(p);
      setTasks(t);
      setUsers(u);
      setSubmissions(s);
      setTimeLogs(logs);
    } catch (err) {
      console.error('Error loading TaskView data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600" />
      </div>
    );
  }

  // Categorize MODULES into Kanban columns: Pending, In Progress, QR, Overdue
  const pendingModules: Module[] = [];
  const inProgressModules: Module[] = [];
  const qrModules: Module[] = [];
  const overdueModules: Module[] = [];

  const filteredModules = modules.filter(p => {
    if (clientFilter && !p.client.toLowerCase().includes(clientFilter.toLowerCase())) return false;
    if (moduleFilter && !p.name.toLowerCase().includes(moduleFilter.toLowerCase()) && !p.id.toLowerCase().includes(moduleFilter.toLowerCase())) return false;
    return true;
  });

  filteredModules.forEach(p => {
    const ptasks = tasks.filter(t => t.moduleId === p.id);
    const hasActiveReview = ptasks.some(t => {
      const sub = submissions.find(s => s.taskId === t.id);
      return sub?.qaStatus === 'Pending' || sub?.qaStatus === 'In Review';
    });

    const isOverdue = p.endDate < todayStr && p.status !== 'Closed' && p.status !== 'Completed';

    if (isOverdue) {
      overdueModules.push(p);
    } else if (p.status === 'Closed' || p.status === 'Completed') {
      // Excluded from active tracking Kanban
    } else if (hasActiveReview) {
      qrModules.push(p);
    } else if (p.status === 'Active') {
      inProgressModules.push(p);
    } else {
      pendingModules.push(p);
    }
  });

  const getProjSummary = (p: Module) => {
    const ptasks = tasks.filter(t => t.moduleId === p.id);
    const total = ptasks.length;
    const done = ptasks.filter(t => t.status === 'Done').length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  };

  return (
    <div className="space-y-6">
      {selectedModule ? (
        <ModuleDetailsView
          module={selectedModule}
          tasks={tasks.filter(t => t.moduleId === selectedModule.id)}
          users={users}
          submissions={submissions}
          timeLogs={timeLogs}
          onClose={() => setSelectedModule(null)}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500 font-medium">Client:</label>
              <input
                type="text"
                placeholder="Filter by client..."
                value={clientFilter}
                onChange={e => setClientFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500 font-medium">Module:</label>
              <input
                type="text"
                placeholder="Search module name or ID..."
                value={moduleFilter}
                onChange={e => setModuleFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* PLANNED Column */}
        <div className="bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col h-full shadow-sm min-w-[300px]">
          <div className="p-3 border-b border-gray-100/80 bg-white/50 backdrop-blur-sm rounded-t-2xl flex items-center justify-between sticky top-0 z-10">
            <h3 className="font-bold text-sm text-gray-800 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gray-400"></div>
              Planned
            </h3>
            <span className="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full font-bold">
              {pendingModules.length}
            </span>
          </div>
          <div className="space-y-3 overflow-y-auto">
            {pendingModules.map(p => {
              const { done, total, pct } = getProjSummary(p);
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedModule(p)}
                  className="bg-white rounded-xl p-4 border-l-4 border-l-gray-400 border border-gray-200 shadow-sm hover:shadow-md cursor-pointer transition transform hover:-translate-y-0.5 flex flex-col space-y-2.5"
                >
                  <div>
                    <h4 className="font-bold text-sm text-gray-800 leading-tight hover:text-purple-600 transition">{p.name}</h4>
                    <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{p.client}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>Milestones</span>
                      <span>{done}/{total}</span>
                    </div>
                    <ProgressBar value={pct} color="bg-gray-400" />
                  </div>
                  <div className="text-[10px] text-gray-400 flex justify-between pt-1 border-t border-gray-50">
                    <span>Type: {p.contentType}</span>
                    <span>End: {p.endDate}</span>
                  </div>
                </div>
              );
            })}
            {pendingModules.length === 0 && (
              <p className="text-xs text-gray-400 italic text-center py-6">No planned modules.</p>
            )}
          </div>
        </div>

        {/* IN PROGRESS Column */}
        <div className="bg-gray-50/60 rounded-2xl p-4 border border-gray-200/50 flex flex-col space-y-3 min-h-[400px]">
          <div className="flex items-center justify-between pb-2 border-b border-gray-200 mb-1">
            <h3 className="font-bold text-sm text-amber-700 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              In Progress
            </h3>
            <span className="bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full font-bold">
              {inProgressModules.length}
            </span>
          </div>
          <div className="space-y-3 overflow-y-auto">
            {inProgressModules.map(p => {
              const { done, total, pct } = getProjSummary(p);
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedModule(p)}
                  className="bg-white rounded-xl p-4 border-l-4 border-l-amber-500 border border-gray-200 shadow-sm hover:shadow-md cursor-pointer transition transform hover:-translate-y-0.5 flex flex-col space-y-2.5"
                >
                  <div>
                    <h4 className="font-bold text-sm text-gray-800 leading-tight hover:text-purple-600 transition">{p.name}</h4>
                    <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{p.client}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>Milestones</span>
                      <span>{done}/{total}</span>
                    </div>
                    <ProgressBar value={pct} color="bg-amber-500" />
                  </div>
                  <div className="text-[10px] text-gray-400 flex justify-between pt-1 border-t border-gray-50">
                    <span>Type: {p.contentType}</span>
                    <span>End: {p.endDate}</span>
                  </div>
                </div>
              );
            })}
            {inProgressModules.length === 0 && (
              <p className="text-xs text-gray-400 italic text-center py-6">No modules in progress.</p>
            )}
          </div>
        </div>

        {/* QR Column */}
        <div className="bg-gray-50/60 rounded-2xl p-4 border border-gray-200/50 flex flex-col space-y-3 min-h-[400px]">
          <div className="flex items-center justify-between pb-2 border-b border-gray-200 mb-1">
            <h3 className="font-bold text-sm text-blue-700 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Quality Review
            </h3>
            <span className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-bold">
              {qrModules.length}
            </span>
          </div>
          <div className="space-y-3 overflow-y-auto">
            {qrModules.map(p => {
              const { done, total, pct } = getProjSummary(p);
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedModule(p)}
                  className="bg-white rounded-xl p-4 border-l-4 border-l-blue-500 border border-gray-200 shadow-sm hover:shadow-md cursor-pointer transition transform hover:-translate-y-0.5 flex flex-col space-y-2.5"
                >
                  <div>
                    <h4 className="font-bold text-sm text-gray-800 leading-tight hover:text-purple-600 transition">{p.name}</h4>
                    <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{p.client}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>Milestones</span>
                      <span>{done}/{total}</span>
                    </div>
                    <ProgressBar value={pct} color="bg-blue-500" />
                  </div>
                  <div className="text-[10px] text-gray-400 flex justify-between pt-1 border-t border-gray-50">
                    <span>Type: {p.contentType}</span>
                    <span>End: {p.endDate}</span>
                  </div>
                </div>
              );
            })}
            {qrModules.length === 0 && (
              <p className="text-xs text-gray-400 italic text-center py-6">No modules in QA/QR.</p>
            )}
          </div>
        </div>

        {/* OVERDUE Column */}
        <div className="bg-gray-50/60 rounded-2xl p-4 border border-gray-200/50 flex flex-col space-y-3 min-h-[400px]">
          <div className="flex items-center justify-between pb-2 border-b border-gray-200 mb-1">
            <h3 className="font-bold text-sm text-red-700 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              Overdue
            </h3>
            <span className="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-bold">
              {overdueModules.length}
            </span>
          </div>
          <div className="space-y-3 overflow-y-auto">
            {overdueModules.map(p => {
              const { done, total, pct } = getProjSummary(p);
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedModule(p)}
                  className="bg-white rounded-xl p-4 border-l-4 border-l-red-500 border border-gray-200 shadow-sm hover:shadow-md cursor-pointer transition transform hover:-translate-y-0.5 flex flex-col space-y-2.5"
                >
                  <div>
                    <h4 className="font-bold text-sm text-gray-800 leading-tight hover:text-purple-600 transition">{p.name}</h4>
                    <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{p.client}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>Milestones</span>
                      <span>{done}/{total}</span>
                    </div>
                    <ProgressBar value={pct} color="bg-red-500" />
                  </div>
                  <div className="text-[10px] text-gray-400 flex justify-between pt-1 border-t border-gray-50">
                    <span>Type: {p.contentType}</span>
                    <span className="text-red-600 font-semibold">End: {p.endDate}</span>
                  </div>
                </div>
              );
            })}
            {overdueModules.length === 0 && (
              <p className="text-xs text-gray-400 italic text-center py-6">No overdue modules.</p>
            )}
          </div>
        </div>
      </div>
      </div>
      )}
    </div>
  );
};

export default TaskView;
