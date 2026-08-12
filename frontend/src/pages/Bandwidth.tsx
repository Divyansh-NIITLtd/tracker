import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Leave, Task, User, Module } from '../types';
import { useAuth } from '../context/AuthContext';

const todayStr = new Date().toISOString().slice(0, 10);

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getDaysOverlap(lStart: string, lEnd: string, wStart: string, wEnd: string): number {
  const start = Math.max(new Date(lStart).getTime(), new Date(wStart).getTime());
  const end = Math.min(new Date(lEnd).getTime(), new Date(wEnd).getTime());
  if (start > end) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

const Bandwidth: React.FC = () => {
  const { user } = useAuth();
  const isLead = user?.role === 'ContentLead' || user?.role === 'Leadership' || user?.role === 'Admin';
  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  
  // Rolling calendar window state
  const [weeksWindow, setWeeksWindow] = useState<number>(1);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  // Leave Form state
  const [leaveForm, setLeaveForm] = useState({
    userId: '',
    startDate: todayStr,
    endDate: todayStr,
  });
  const [addingLeave, setAddingLeave] = useState(false);

  const loadData = () => {
    Promise.all([
      api.getUsers(),
      api.getTasks(),
      api.getLeaves(),
      api.getModules()
    ]).then(([u, t, l, p]) => {
      const activeMembers = u.filter(x => ['ID', 'GD'].includes(x.role));
      setUsers(activeMembers);
      setTasks(t);
      setLeaves(l);
      setModules(p);
      if (activeMembers.length > 0 && !leaveForm.userId) {
        setLeaveForm(prev => ({ ...prev, userId: activeMembers[0].id }));
      }
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.userId || !leaveForm.startDate || !leaveForm.endDate) return;
    setAddingLeave(true);
    try {
      await api.addLeave({
        userId: leaveForm.userId,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
      });
      loadData();
      // Reset dates
      setLeaveForm(prev => ({ ...prev, startDate: todayStr, endDate: todayStr }));
    } finally {
      setAddingLeave(false);
    }
  };

  const handleDeleteLeave = async (leave: Leave) => {
    if (!window.confirm(`Are you sure you want to delete this leave entry?`)) return;
    await api.deleteLeave(leave);
    loadData();
  };

  // Window bounds
  const windowStart = todayStr;
  const windowEnd = addDays(todayStr, weeksWindow * 7 - 1);

  const getMemberAllocations = (userId: string) => {
    // Return tasks assigned to this user that are due within the selected window and not Done
    return tasks.filter(t => 
      t.assignedUserId === userId && 
      t.status !== 'Done' && 
      t.dueDate >= windowStart && 
      t.dueDate <= windowEnd
    );
  };

  const getMemberLeaveHours = (userId: string) => {
    // Find all leaves overlapping with the selected window
    return leaves
      .filter(l => l.userId === userId)
      .reduce((sum, l) => {
        const overlapDays = getDaysOverlap(l.startDate, l.endDate, windowStart, windowEnd);
        return sum + (overlapDays * 8); // 8 hours per leave day
      }, 0);
  };

  const moduleName = (moduleId: string) => {
    return modules.find(p => p.id === moduleId)?.name ?? moduleId;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-gray-500 bg-white border border-gray-200 px-3 py-1.5 rounded-xl shadow-sm">
            Window: <strong className="text-gray-700">{windowStart}</strong> to <strong className="text-gray-700">{windowEnd}</strong> ({weeksWindow * 7} days)
          </span>
        </div>

        {/* Calendar Window Selector */}
        <div className="flex items-center gap-2 bg-white border border-gray-200 px-3 py-1.5 rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Capacity Window:</span>
          <select 
            value={weeksWindow} 
            onChange={e => setWeeksWindow(Number(e.target.value))}
            className="text-sm font-medium border-0 bg-transparent text-purple-700 focus:ring-0 cursor-pointer"
          >
            <option value={1}>1 Week (Current)</option>
            <option value={2}>2 Weeks</option>
            <option value={4}>4 Weeks (Month)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main Bandwidth Table */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-sm text-gray-700">Team Allocation Breakdown</h2>
            <span className="text-xs text-gray-400">Click a row to see detailed task breakdown</span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-3">Team Member</th>
                <th className="text-left px-4 py-3">Net Capacity</th>
                <th className="text-left px-4 py-3">Hours Allocated</th>
                <th className="text-left px-4 py-3">Utilisation</th>
                <th className="text-left px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => {
                const totalCapHours = u.hoursPerWeek * weeksWindow;
                const leaveHours = getMemberLeaveHours(u.id);
                const netCapacity = Math.max(0, totalCapHours - leaveHours);
                
                const allocations = getMemberAllocations(u.id);
                const allocatedHours = allocations.reduce((s, t) => s + t.estimatedHours, 0);
                
                const utilPct = netCapacity > 0 ? Math.round((allocatedHours / netCapacity) * 100) : (allocatedHours > 0 ? 999 : 0);
                const isConflict = utilPct > 100;
                
                let badgeColor = "bg-green-50 text-green-700 border-green-200";
                let statusLabel = "Available";
                if (isConflict) {
                  badgeColor = "bg-red-50 text-red-700 border-red-200 animate-pulse";
                  statusLabel = "Overallocated Conflict";
                } else if (leaveHours > 0 && netCapacity === 0) {
                  badgeColor = "bg-purple-50 text-purple-700 border-purple-200";
                  statusLabel = "On Leave";
                } else if (utilPct >= 80) {
                  badgeColor = "bg-amber-50 text-amber-700 border-amber-200";
                  statusLabel = "Optimal load";
                }

                const isExpanded = expandedUser === u.id;

                return (
                  <React.Fragment key={u.id}>
                    <tr 
                      onClick={() => setExpandedUser(isExpanded ? null : u.id)}
                      className={`border-b border-gray-50 hover:bg-purple-50/20 transition cursor-pointer ${isExpanded ? 'bg-purple-50/10' : ''}`}
                    >
                      <td className="px-4 py-4.5 font-medium flex flex-col">
                        <span>{u.name}</span>
                        <span className="text-[10px] text-gray-400 font-normal uppercase">{u.role === 'ID' ? 'ID Designer' : 'GD Designer'} · {u.hoursPerWeek}h/wk</span>
                      </td>
                      <td className="px-4 py-4.5 text-gray-600">
                        {netCapacity}h <span className="text-xs text-gray-400 font-normal">({totalCapHours}h base - {leaveHours}h leave)</span>
                      </td>
                      <td className="px-4 py-4.5 font-medium text-gray-700">
                        {allocatedHours}h <span className="text-xs text-gray-400 font-normal">({allocations.length} tasks)</span>
                      </td>
                      <td className="px-4 py-4.5">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-100 rounded-full h-1.5">
                            <div 
                              className={`h-1.5 rounded-full ${isConflict ? 'bg-red-500' : utilPct >= 80 ? 'bg-amber-500' : 'bg-green-500'}`} 
                              style={{ width: `${Math.min(utilPct, 100)}%` }} 
                            />
                          </div>
                          <span className={`text-xs font-semibold ${isConflict ? 'text-red-600' : utilPct >= 80 ? 'text-amber-600' : 'text-green-600'}`}>
                            {utilPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeColor}`}>
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-gray-50/40 border-b border-gray-100">
                        <td colSpan={5} className="px-6 py-4">
                          <div className="space-y-2">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Active Task Breakdown for this window:</h4>
                            {allocations.length === 0 ? (
                              <p className="text-xs text-gray-400 italic">No tasks assigned in this calendar window.</p>
                            ) : (
                              <div className="overflow-hidden border border-gray-100 rounded-lg bg-white">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-gray-400 bg-gray-50/80 border-b border-gray-100">
                                      <th className="text-left px-3 py-2">Module</th>
                                      <th className="text-left px-3 py-2">Task</th>
                                      <th className="text-left px-3 py-2">Hours</th>
                                      <th className="text-left px-3 py-2">Due Date</th>
                                      <th className="text-left px-3 py-2">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {allocations.map(t => (
                                      <tr key={t.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                                        <td className="px-3 py-2 font-medium text-gray-700">{moduleName(t.moduleId)}</td>
                                        <td className="px-3 py-2 text-gray-600">
                                          {t.subDeliverable}
                                          <span className="text-[10px] text-gray-400 ml-1">({t.deliverable})</span>
                                        </td>
                                        <td className="px-3 py-2 font-semibold text-gray-700">{t.estimatedHours}h</td>
                                        <td className="px-3 py-2 text-gray-500">{t.dueDate}</td>
                                        <td className="px-3 py-2">
                                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${t.status === 'In Progress' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'}`}>
                                            {t.status}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Leave Logs & Leave Management */}
        <div className="space-y-6">
          {/* Add Leave Form */}
          {isLead && (
            <form onSubmit={handleAddLeave} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm space-y-4">
              <h3 className="font-semibold text-sm text-gray-700">Log Team Leave</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-gray-500 block mb-1">Team Member</label>
                  <select 
                    required
                    value={leaveForm.userId}
                    onChange={e => setLeaveForm(prev => ({ ...prev, userId: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  >
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium text-gray-500 block mb-1">Start Date</label>
                    <input 
                      type="date" 
                      required 
                      value={leaveForm.startDate} 
                      onChange={e => setLeaveForm(prev => ({ ...prev, startDate: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs" 
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-gray-500 block mb-1">End Date</label>
                    <input 
                      type="date" 
                      required 
                      value={leaveForm.endDate} 
                      onChange={e => setLeaveForm(prev => ({ ...prev, endDate: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs" 
                    />
                  </div>
                </div>
              </div>

              <button 
                type="submit" 
                disabled={addingLeave}
                className="w-full bg-purple-600 text-white text-xs font-semibold py-2 rounded-lg hover:bg-purple-700 disabled:opacity-55"
              >
                {addingLeave ? 'Logging...' : 'Log Leave Entry'}
              </button>
            </form>
          )}

          {/* Active Leave Records */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm space-y-3">
            <h3 className="font-semibold text-sm text-gray-700">Active Leave Schedule</h3>
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {leaves.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No leaves logged currently.</p>
              ) : (
                leaves.map((l, i) => {
                  const m = users.find(u => u.id === l.userId);
                  return (
                    <div key={i} className="flex items-center justify-between p-2 border border-gray-50 rounded-lg hover:bg-gray-50 text-xs">
                      <div>
                        <p className="font-semibold text-gray-700">{m ? m.name : l.userId}</p>
                        <p className="text-[10px] text-gray-400">{l.startDate} to {l.endDate}</p>
                      </div>
                      {isLead && (
                        <button 
                          onClick={() => handleDeleteLeave(l)}
                          className="text-red-500 hover:text-red-700 font-bold px-2 py-1 text-base leading-none"
                          title="Delete leave record"
                        >
                          &times;
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Bandwidth;
