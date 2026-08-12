import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { Module, Submission, Task, TimeLog } from '../types';


// ─── Status helpers ───────────────────────────────────────────────────────────

const TASK_STATUS_OPTIONS: Task['status'][] = ['To Do', 'In Progress', 'Done'];
const TASK_STATUS_COLOR: Record<string, string> = {
  'To Do': 'bg-gray-100 text-gray-600 border border-gray-200',
  'In Progress': 'bg-amber-50 text-amber-700 border border-amber-100',
  'Done': 'bg-green-50 text-green-700 border border-green-100',
};

const QA_STATUS_COLOR: Record<string, string> = {
  'Pending': 'bg-yellow-50 text-yellow-700 border border-yellow-100',
  'In Review': 'bg-blue-50 text-blue-700 border border-blue-100',
  'Approved': 'bg-green-50 text-green-700 border border-green-100',
  'Changes Required': 'bg-red-50 text-red-700 border border-red-100',
};

const todayStr = new Date().toISOString().slice(0, 10);

// ─── Submit Work Modal ────────────────────────────────────────────────────────

const SubmitModal: React.FC<{
  task: Task;
  moduleName: string;
  clientName?: string;
  existing?: Submission;
  onDone: () => void;
  onClose: () => void;
}> = ({ task, moduleName, clientName, existing, onDone, onClose }) => {
  const { user } = useAuth();
  const [fileName, setFileName] = useState(existing?.fileName ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setFileName(e.target.files[0].name);
  };

  const handleSubmit = async () => {
    if (!user || !fileName) return;
    setSaving(true);
    try {
      if (existing) {
        await api.updateSubmission(existing.id, { fileName, notes, qaStatus: 'Pending' });
      } else {
        await api.createSubmission({
          taskId: task.id,
          moduleId: task.moduleId,
          userId: user.id,
          deliverable: task.deliverable,
          subDeliverable: task.subDeliverable,
          fileName,
          notes,
        });
      }
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Submit Work</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
            {clientName && <p><span className="text-gray-400">Client:</span> <strong>{clientName}</strong></p>}
            <p><span className="text-gray-400">Module:</span> <strong>{moduleName}</strong></p>
            <p><span className="text-gray-400">Sub-deliverable:</span> {task.subDeliverable}</p>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Upload File</label>
            <input type="file" onChange={handleFileChange}
              className="w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100" />
            {fileName && <p className="text-xs text-gray-500 mt-1">📎 {fileName}</p>}
            <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
              <span>⚠️</span> SharePoint link details will be automatically recorded upon upload
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Notes for Reviewer (optional)</label>
            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Any context or notes for the SDM…"
              className="w-full border border-gray-200 rounded px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button onClick={onClose} className="text-sm border border-gray-200 px-4 py-2 rounded hover:bg-gray-50">Cancel</button>
          <button onClick={handleSubmit} disabled={saving || !fileName}
            className="text-sm bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 disabled:opacity-60">
            {saving ? 'Submitting…' : existing ? 'Resubmit' : 'Submit for QA'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
//
// ─── Task Time Log Modal ──────────────────────────────────────────────────────

const TaskTimeLogModal: React.FC<{
  task: Task;
  timeLogs: TimeLog[];
  moduleName?: string;
  clientName?: string;
  onClose: () => void;
  onRefresh: () => void;
}> = ({ task, timeLogs, moduleName, clientName, onClose, onRefresh }) => {
  const { user } = useAuth();
  const [date, setDate] = useState(todayStr);
  const [hours, setHours] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);

  // Filter existing logs for this task across all dates
  const taskHistory = timeLogs
    .map(log => {
      const entry = log.entries.find(e => e.taskId === task.id);
      return entry ? { date: log.date, hours: entry.hours } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b!.date.localeCompare(a!.date)); // Sort latest first

  const totalLogged = taskHistory.reduce((sum, h) => sum + h!.hours, 0);

  const handleSave = async () => {
    if (!user || !hours || hours <= 0) return;
    setSaving(true);
    try {
      // Find if there's already a TimeLog for the selected date
      let existingLog = timeLogs.find(l => l.date === date);

      if (existingLog) {
        // Update existing log document
        const newEntries = [...existingLog.entries];
        const taskIdx = newEntries.findIndex(e => e.taskId === task.id);
        if (taskIdx >= 0) {
          // Add to existing hours for that day
          newEntries[taskIdx] = { ...newEntries[taskIdx], hours: newEntries[taskIdx].hours + Number(hours) };
        } else {
          newEntries.push({ taskId: task.id, hours: Number(hours) });
        }
        await api.updateTimeLog(existingLog.id, {
          userId: user.id,
          date,
          entries: newEntries,
          notes: existingLog.notes
        });
      } else {
        // Create new log document
        await api.saveTimeLog({
          userId: user.id,
          date,
          entries: [{ taskId: task.id, hours: Number(hours) }],
          notes: ''
        });
      }
      onRefresh();
      onClose();
    } catch (e) {
      alert("Failed to log time");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3 border-b border-gray-100 flex justify-between items-center bg-purple-50/50">
          <h3 className="font-bold text-gray-800 text-sm">Log Time</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>
        <div className="px-5 py-4 flex-1 overflow-y-auto space-y-4">
          <div>
            {(clientName || moduleName) && (
              <p className="text-[10px] font-bold text-purple-700 mb-1.5 uppercase tracking-wide">
                {clientName ? `${clientName} | ` : ''}{moduleName}
              </p>
            )}
            <div className="flex justify-between items-start gap-2">
              <p className="text-sm font-bold text-gray-800 leading-tight">{task.subDeliverable}</p>
              <div className={`px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap ${totalLogged > task.estimatedHours ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                {totalLogged}h / {task.estimatedHours}h
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1 block">Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 focus:ring-1 focus:ring-purple-500 outline-none" />
            </div>
            <div className="w-24">
              <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1 block">Hours</label>
              <input type="number" min={0.5} step={0.5} placeholder="0" value={hours} onChange={e => setHours(e.target.value === '' ? '' : Number(e.target.value))} className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 text-center focus:ring-1 focus:ring-purple-500 outline-none" />
            </div>
          </div>
          <button onClick={handleSave} disabled={saving || !hours || hours <= 0} className="w-full bg-purple-600 text-white font-bold text-xs py-2 rounded shadow-sm hover:bg-purple-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : 'Save Time Entry'}
          </button>
          
          {taskHistory.length > 0 && (
            <div className="pt-4 border-t border-gray-100 mt-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Previous Logs</h4>
              <div className="space-y-1.5">
                {taskHistory.map((h, i) => (
                  <div key={i} className="flex justify-between items-center bg-gray-50 px-3 py-1.5 rounded border border-gray-100">
                    <span className="text-xs font-semibold text-gray-600">{h!.date}</span>
                    <span className="text-xs font-bold text-purple-700">{h!.hours}h</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

// ─── My Tasks tab ─────────────────────────────────────────────────────────────

const TasksTab: React.FC<{ 
  tasks: Task[]; 
  modules: Module[]; 
  loggedHoursMap: Record<string, number>;
  submissions: Submission[];
  timeLogs: TimeLog[];
  onRefresh: () => void 
}> = ({ tasks, modules, loggedHoursMap, submissions, timeLogs, onRefresh }) => {
  const [updating, setUpdating] = useState<string | null>(null);
  const [logTimeTask, setLogTimeTask] = useState<Task | null>(null);

  const isTaskLocked = (task: Task) => {
    const moduleObj = modules.find(m => m.id === task.moduleId);
    if (!moduleObj) return false;

    // 1. Deliverable dependency check
    const deliverableDependencies = moduleObj.deliverableDependencies ?? {};
    const predDeliv = deliverableDependencies[task.deliverable];
    if (predDeliv) {
      const predTasks = tasks.filter(t => t.moduleId === task.moduleId && t.deliverable === predDeliv);
      if (predTasks.some(t => t.status !== 'Done')) {
        return { reason: `Preceding deliverable "${predDeliv}" is not completed.` };
      }
    }

    // 2. Sub-deliverable sequencing check
    const sequentialSubDeliverables = moduleObj.sequentialSubDeliverables ?? {};
    if (sequentialSubDeliverables[task.deliverable]) {
      const dTasks = tasks.filter(t => t.moduleId === task.moduleId && t.deliverable === task.deliverable);
      
      const getBaseName = (name: string) => name.split(' (Part ')[0];
      const getPartNum = (name: string) => {
        const match = name.match(/\(Part (\d+)\/\d+\)/);
        return match ? parseInt(match[1], 10) : 1;
      };

      const baseTask = getBaseName(task.subDeliverable);
      const partTask = getPartNum(task.subDeliverable);

      const isPreceding = dTasks.some(t => {
        if (t.id === task.id) return false;
        if (t.status === 'Done') return false;

        const baseT = getBaseName(t.subDeliverable);
        const partT = getPartNum(t.subDeliverable);

        if (t.dueDate < task.dueDate) return true;
        if (baseT === baseTask && partT < partTask) return true;
        return false;
      });

      if (isPreceding) {
        return { reason: `Preceding sub-deliverables in "${task.deliverable}" are not completed.` };
      }
    }

    return false;
  };

  const handleStatusChange = async (task: Task, newStatus: Task['status']) => {
    setUpdating(task.id);
    try {
      await api.updateTask(task.id, { status: newStatus });
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update task status.');
    } finally {
      setUpdating(null);
    }
  };

  const moduleName = (id: string) => modules.find(p => p.id === id)?.name ?? id;
  const clientName = (id: string) => modules.find(p => p.id === id)?.client ?? '';

  // Determine which column a task belongs to
  const getColumn = (task: Task) => {
    const sub = submissions.find(s => s.taskId === task.id);
    if (sub && ['Pending', 'In Review'].includes(sub.qaStatus)) return 'In Preview';
    if (task.status === 'Done') return 'Done';
    if (task.dueDate < todayStr) return 'Overdue';
    return 'Ongoing';
  };

  const activeTasks = [...tasks].filter(t => t.status !== 'Done').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const getPriority = (task: Task) => {
    if (task.status === 'Done') return null;
    const index = activeTasks.findIndex(t => t.id === task.id);
    if (index === 0) return { label: 'P1', color: 'bg-red-100 text-red-700 border-red-200' };
    if (index === 1) return { label: 'P2', color: 'bg-orange-100 text-orange-700 border-orange-200' };
    if (index === 2) return { label: 'P3', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' };
    return null;
  };

  const overdue = tasks.filter(t => getColumn(t) === 'Overdue');
  const ongoing = tasks.filter(t => getColumn(t) === 'Ongoing');
  const inPreview = tasks.filter(t => getColumn(t) === 'In Preview');
  const done = tasks.filter(t => getColumn(t) === 'Done');

  const renderCard = (task: Task) => {
    const est = task.estimatedHours;
    const logged = loggedHoursMap[task.id] ?? 0;
    const sub = submissions.find(s => s.taskId === task.id);
    const priority = getPriority(task);
    const locked = isTaskLocked(task);

    return (
      <div 
        key={task.id} 
        onClick={() => setLogTimeTask(task)}
        className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex flex-col gap-2 relative transition hover:shadow-md cursor-pointer hover:border-purple-300"
      >
        {updating === task.id && <div className="absolute inset-0 bg-white/50 z-10 rounded-lg"></div>}
        <div>
          <div className="flex justify-between items-start gap-1">
            <div className="flex flex-col gap-0.5 min-w-0 max-w-full">
              {clientName(task.moduleId) && (
                <span className="text-[9px] font-bold text-purple-400/90 uppercase tracking-wider truncate">
                  {clientName(task.moduleId)}
                </span>
              )}
              <p className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100 inline-block truncate max-w-full" title={moduleName(task.moduleId)}>
                {moduleName(task.moduleId)}
              </p>
            </div>
            {priority && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold flex-shrink-0 ${priority.color}`}>
                {priority.label}
              </span>
            )}
          </div>
          <h4 className="font-bold text-gray-800 text-sm mt-1">{task.subDeliverable}</h4>
        </div>
        
        <div className="flex items-center justify-between text-xs mt-1">
           <span className={task.dueDate < todayStr && task.status !== 'Done' ? 'text-red-600 font-bold' : 'text-gray-500 font-medium'}>
              📅 {task.dueDate}
           </span>
           <span className="text-gray-500 font-medium text-[11px]">⏱️ {logged}h / {est}h</span>
        </div>

        <div className="pt-2 border-t border-gray-50 flex items-center justify-between gap-1 mt-1" onClick={e => e.stopPropagation()}>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-[10px] px-1.5 py-1 rounded border font-bold truncate ${TASK_STATUS_COLOR[task.status]}`}>
              {task.status}
            </span>
            {task.status === 'To Do' && (
              <button
                onClick={async () => {
                  if (locked) {
                    alert(`Cannot start task: ${locked.reason}`);
                    return;
                  }
                  await handleStatusChange(task, 'In Progress');
                }}
                disabled={!!locked}
                className="text-[10px] bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:hover:bg-purple-600 text-white font-bold px-2 py-1 rounded shadow-sm transition"
              >
                Start Task
              </button>
            )}
          </div>
          {locked ? (
            <span className="text-[10px] text-red-500 font-bold flex items-center gap-1 bg-red-50 px-1.5 py-0.5 rounded border border-red-100" title={locked.reason}>
              🔒 Locked
            </span>
          ) : (
            sub && (
              <span className={`text-[9px] px-1.5 py-1 rounded border font-bold truncate ${QA_STATUS_COLOR[sub.qaStatus]}`}>
                QA: {sub.qaStatus}
              </span>
            )
          )}
        </div>
      </div>
    );
  };

  const renderColumn = (title: string, columnTasks: Task[], titleColor: string, borderColor: string) => (
    <div className={`flex flex-col rounded-xl border ${borderColor} bg-gray-50/50 overflow-hidden`}>
      <div className={`p-3 border-b ${borderColor} flex justify-between items-center bg-white`}>
        <h3 className={`text-xs font-bold uppercase tracking-wider ${titleColor}`}>{title}</h3>
        <span className={`text-[10px] bg-gray-100 ${titleColor} font-bold px-2 py-0.5 rounded-full`}>{columnTasks.length}</span>
      </div>
      <div className="flex-1 p-3 space-y-3 overflow-y-auto" style={{ maxHeight: '65vh' }}>
        {columnTasks.map(renderCard)}
        {columnTasks.length === 0 && (
          <div className="text-xs text-gray-400 text-center py-8 italic border-2 border-dashed border-gray-200 rounded-lg bg-gray-50/50">No tasks</div>
        )}
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {renderColumn('Ongoing', ongoing, 'text-blue-600', 'border-blue-100')}
      {renderColumn('In Review', inPreview, 'text-amber-600', 'border-amber-100')}
      {/* {renderColumn('Done', done, 'text-green-600', 'border-green-100')} */}
      {renderColumn('Overdue', overdue, 'text-red-600', 'border-red-100')}

      {logTimeTask && (
        <TaskTimeLogModal 
          task={logTimeTask} 
          timeLogs={timeLogs} 
          moduleName={moduleName(logTimeTask.moduleId)}
          clientName={clientName(logTimeTask.moduleId)}
          onClose={() => setLogTimeTask(null)} 
          onRefresh={onRefresh} 
        />
      )}
    </div>
  );
};

// ─── My Submissions tab ───────────────────────────────────────────────────────

const SubmissionsTab: React.FC<{ tasks: Task[]; modules: Module[]; submissions: Submission[]; onRefresh: () => void }> = ({ tasks, modules, submissions, onRefresh }) => {
  const [submitTarget, setSubmitTarget] = useState<Task | null>(null);
  const [clientFilter, setClientFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');

  const isTaskLocked = (task: Task) => {
    const moduleObj = modules.find(m => m.id === task.moduleId);
    if (!moduleObj) return false;

    // 1. Deliverable dependency check
    const deliverableDependencies = moduleObj.deliverableDependencies ?? {};
    const predDeliv = deliverableDependencies[task.deliverable];
    if (predDeliv) {
      const predTasks = tasks.filter(t => t.moduleId === task.moduleId && t.deliverable === predDeliv);
      if (predTasks.some(t => t.status !== 'Done')) {
        return { reason: `Preceding deliverable "${predDeliv}" is not completed.` };
      }
    }

    // 2. Sub-deliverable sequencing check
    const sequentialSubDeliverables = moduleObj.sequentialSubDeliverables ?? {};
    if (sequentialSubDeliverables[task.deliverable]) {
      const dTasks = tasks.filter(t => t.moduleId === task.moduleId && t.deliverable === task.deliverable);
      
      const getBaseName = (name: string) => name.split(' (Part ')[0];
      const getPartNum = (name: string) => {
        const match = name.match(/\(Part (\d+)\/\d+\)/);
        return match ? parseInt(match[1], 10) : 1;
      };

      const baseTask = getBaseName(task.subDeliverable);
      const partTask = getPartNum(task.subDeliverable);

      const isPreceding = dTasks.some(t => {
        if (t.id === task.id) return false;
        if (t.status === 'Done') return false;

        const baseT = getBaseName(t.subDeliverable);
        const partT = getPartNum(t.subDeliverable);

        if (t.dueDate < task.dueDate) return true;
        if (baseT === baseTask && partT < partTask) return true;
        return false;
      });

      if (isPreceding) {
        return { reason: `Preceding sub-deliverables in "${task.deliverable}" are not completed.` };
      }
    }

    return false;
  };

  const moduleName = (moduleId: string) =>
  modules.find(m => m.id === moduleId)?.name ?? '—';
  const clientName = (id: string) => modules.find(p => p.id === id)?.client ?? '';
  const submissionFor = (taskId: string) => submissions.find(s => s.taskId === taskId);
  const filteredTasks = tasks.filter(task => {
    const module = modules.find(m => m.id === task.moduleId);

    if (
      clientFilter &&
      !(module?.client ?? '')
        .toLowerCase()
        .includes(clientFilter.toLowerCase())
    ) {
      return false;
    }

    if (
      moduleFilter &&
      !(
        (module?.name ?? '').toLowerCase().includes(moduleFilter.toLowerCase()) ||
        task.deliverable.toLowerCase().includes(moduleFilter.toLowerCase()) ||
        task.subDeliverable.toLowerCase().includes(moduleFilter.toLowerCase())
      )
    ) {
      return false;
    }

    return true;
  });
  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-400">Submit completed work for QA review. Upload files to update link records.</p>
    <div className="flex flex-wrap items-center gap-4 mt-4">

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500 font-medium">
          Client:
        </span>

        <input
          type="text"
          placeholder="Filter by client..."
          value={clientFilter}
          onChange={e => setClientFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg w-48"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500 font-medium">
          Module:
        </span>

        <input
          type="text"
          placeholder="Search module..."
          value={moduleFilter}
          onChange={e => setModuleFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg w-64"
        />
      </div>

    </div>
      {tasks.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-400">No tasks to submit.</div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3">Task Details</th>
              <th className="text-left px-4 py-3">Module</th>
              <th className="text-left px-4 py-3">File Submitted</th>
              <th className="text-left px-4 py-3">QA Status</th>
              <th className="text-left px-4 py-3">QA Score</th>
              <th className="text-left px-4 py-3">QA Feedback</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {filteredTasks.map(task => {
              const sub = submissionFor(task.id);
              const locked = isTaskLocked(task);
              return (
                <tr key={task.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-medium">
                    <p className="text-gray-800">{task.subDeliverable}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div className="flex flex-col">
                      {clientName(task.moduleId) && (
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{clientName(task.moduleId)}</span>
                      )}
                      <span className="font-semibold text-gray-800">{moduleName(task.moduleId)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {sub ? (
                      <span className="text-xs text-gray-600 flex flex-col">
                        <span className="flex items-center gap-1 font-medium">📎 {sub.fileName}</span>
                        <span className="text-[10px] text-gray-400">Submitted: {sub.submittedAt.slice(0, 10)}</span>
                      </span>
                    ) : <span className="text-gray-300 text-xs">Not submitted yet</span>}
                  </td>
                  <td className="px-4 py-3">
                    {sub ? (
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${QA_STATUS_COLOR[sub.qaStatus]}`}>
                        {sub.qaStatus}
                      </span>
                    ) : <span className="text-gray-300 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    {sub?.qaScore ? (
                      <span className="text-sm font-bold text-purple-600">{sub.qaScore}/10</span>
                    ) : <span className="text-gray-300 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 max-w-[180px]">
                    {sub?.qaFeedback ? (
                      <span className="text-xs text-gray-600">{sub.qaFeedback}</span>
                    ) : <span className="text-gray-300 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {locked ? (
                      <span className="text-xs text-red-500 font-bold flex items-center justify-end gap-1 bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-100 inline-flex" title={locked.reason}>
                        🔒 Locked
                      </span>
                    ) : (
                      <button onClick={() => setSubmitTarget(task)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
                          sub?.qaStatus === 'Approved'
                            ? 'border-gray-100 text-gray-300 cursor-default'
                            : 'border-purple-200 text-purple-600 hover:bg-purple-50'
                        }`}
                        disabled={sub?.qaStatus === 'Approved'}>
                        {sub ? (sub.qaStatus === 'Approved' ? 'Approved ✓' : 'Resubmit') : 'Submit Work'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {submitTarget && (
        <SubmitModal
          task={submitTarget}
          moduleName={moduleName(submitTarget.moduleId)}
          clientName={clientName(submitTarget.moduleId)}
          existing={submissionFor(submitTarget.id)}
          onDone={() => { setSubmitTarget(null); onRefresh(); }}
          onClose={() => setSubmitTarget(null)}
        />
      )}
    </div>
  );
};

// ─── My Calendar View tab ───────────────────────────────────────────────────

const CalendarTab: React.FC<{
  tasks: Task[];
  modules: Module[];
}> = ({ tasks, modules }) => {
  const [view, setView] = useState<'month' | 'week'>('month');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDayStr, setSelectedDayStr] = useState<string | null>(todayStr);

  const moduleName = (id: string) => modules.find(p => p.id === id)?.name ?? id;
  const clientName = (id: string) => modules.find(p => p.id === id)?.client ?? '';

  // Month calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0);
  const totalDays = endOfMonth.getDate();
  const startDayOfWeek = startOfMonth.getDay(); // 0 = Sun, 1 = Mon...

  // Navigation handlers
  const handlePrev = () => {
    if (view === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    }
  };

  const handleNext = () => {
    if (view === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
    setSelectedDayStr(todayStr);
  };

  // Format Helper
  const pad = (n: number) => String(n).padStart(2, '0');

  // Week calculation helpers
  const getWeekDays = (baseDate: Date) => {
    const day = baseDate.getDay();
    // Start week on Monday
    const diff = baseDate.getDate() - day + (day === 0 ? -6 : 1);
    const startOfWeek = new Date(baseDate);
    startOfWeek.setDate(diff);
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const weekDays = getWeekDays(currentDate);

  // Month header text
  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  
  // Week header text
  const weekStartStr = weekDays[0] ? weekDays[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
  const weekEndStr = weekDays[6] ? weekDays[6].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  // Get tasks due on a specific date (YYYY-MM-DD)
  const getTasksForDate = (dateStr: string) => {
    return tasks.filter(t => t.dueDate === dateStr);
  };

  // Render Month View
  const renderMonthView = () => {
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const cells: React.ReactNode[] = [];

    // Empty cells at start
    for (let i = 0; i < startDayOfWeek; i++) {
      cells.push(<div key={`empty-${i}`} className="bg-gray-50/30 h-28 border border-gray-100/60" />);
    }

    // Days in month
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
      const dayTasks = getTasksForDate(dateStr);
      const isSelected = selectedDayStr === dateStr;
      const isToday = todayStr === dateStr;

      cells.push(
        <div
          key={`day-${day}`}
          onClick={() => setSelectedDayStr(dateStr)}
          className={`h-28 border border-gray-100 p-1.5 flex flex-col justify-between transition cursor-pointer select-none relative hover:bg-purple-50/20 ${
            isSelected ? 'bg-purple-50/40 border-purple-300 ring-1 ring-purple-300/40 z-10' : 'bg-white'
          } ${isToday ? 'border-purple-400 font-bold' : ''}`}
        >
          <div className="flex justify-between items-center mb-1">
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                isToday ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-700'
              }`}
            >
              {day}
            </span>
            {dayTasks.length > 0 && (
              <span className="text-[10px] bg-purple-50 text-purple-700 border border-purple-100 px-1.5 py-0.2 rounded font-bold">
                {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
              </span>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 max-h-[70px]">
            {dayTasks.slice(0, 3).map(task => (
              <div
                key={task.id}
                className={`text-[10px] truncate px-1 py-0.5 rounded border transition-all ${
                  task.status === 'Done'
                    ? 'bg-green-50/50 text-green-700 border-green-100 opacity-60 line-through'
                    : task.status === 'In Progress'
                    ? 'bg-amber-50 text-amber-700 border-amber-100'
                    : 'bg-gray-50 text-gray-600 border-gray-150'
                }`}
                title={`${clientName(task.moduleId) ? clientName(task.moduleId) + ' | ' : ''}${moduleName(task.moduleId)} - ${task.subDeliverable}`}
              >
                {task.subDeliverable}
              </div>
            ))}
            {dayTasks.length > 3 && (
              <div className="text-[9px] text-gray-400 font-semibold pl-1">
                + {dayTasks.length - 3} more
              </div>
            )}
          </div>
        </div>
      );
    }

    // Fill remaining cells to make a multiple of 7
    const totalCells = cells.length;
    const remaining = 42 - totalCells; // 6 rows of 7
    const fillCells = remaining >= 0 ? remaining : (7 - (totalCells % 7)) % 7;
    for (let i = 0; i < fillCells; i++) {
      cells.push(<div key={`empty-end-${i}`} className="bg-gray-50/30 h-28 border border-gray-100/60" />);
    }

    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden animate-fadeIn">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50/70 text-center py-2.5">
          {weekdays.map(d => (
            <span key={d} className="text-xs font-bold uppercase tracking-wider text-gray-400">
              {d}
            </span>
          ))}
        </div>
        {/* Calendar days grid */}
        <div className="grid grid-cols-7">
          {cells}
        </div>
      </div>
    );
  };

  // Render Week View
  const renderWeekView = () => {
    return (
      <div className="grid grid-cols-7 gap-3 animate-fadeIn">
        {weekDays.map((date, idx) => {
          const dateStr = date.toISOString().slice(0, 10);
          const dayTasks = getTasksForDate(dateStr);
          const isToday = todayStr === dateStr;
          const dayName = date.toLocaleDateString('en-IN', { weekday: 'short' });
          const dayNum = date.getDate();

          return (
            <div
              key={idx}
              className={`rounded-xl border flex flex-col min-h-[350px] shadow-sm overflow-hidden transition-all ${
                isToday ? 'border-purple-400 bg-purple-50/10 ring-1 ring-purple-400/20' : 'border-gray-100 bg-white'
              }`}
            >
              {/* Day Header */}
              <div className={`p-3 text-center border-b border-gray-100 flex flex-col items-center justify-center ${
                isToday ? 'bg-purple-600/5' : 'bg-gray-50/40'
              }`}>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isToday ? 'text-purple-600' : 'text-gray-400'}`}>
                  {dayName}
                </span>
                <span className={`text-lg font-extrabold mt-0.5 w-8 h-8 rounded-full flex items-center justify-center ${
                  isToday ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-800'
                }`}>
                  {dayNum}
                </span>
              </div>

              {/* Tasks List */}
              <div className="flex-1 p-2 space-y-2 overflow-y-auto bg-white/50">
                {dayTasks.length === 0 ? (
                  <div className="text-[10px] text-gray-400 text-center py-8 font-medium italic">
                    No tasks due
                  </div>
                ) : (
                  dayTasks.map(task => (
                    <div
                      key={task.id}
                      className={`p-2.5 rounded-lg border shadow-sm flex flex-col justify-between space-y-1.5 transition hover:shadow ${
                        task.status === 'Done'
                          ? 'bg-green-50/30 border-green-150 opacity-60'
                          : task.status === 'In Progress'
                          ? 'bg-amber-50/60 border-amber-150'
                          : 'bg-gray-50/60 border-gray-200'
                      }`}
                    >
                      <div>
                        {clientName(task.moduleId) && (
                          <p className="text-[9px] font-bold text-purple-400/90 uppercase tracking-wider truncate">
                            {clientName(task.moduleId)}
                          </p>
                        )}
                        <p className="text-[10px] font-extrabold text-purple-700 truncate" title={moduleName(task.moduleId)}>
                          {moduleName(task.moduleId)}
                        </p>
                        <p className="text-xs font-bold text-gray-800 mt-0.5 leading-snug">
                          {task.subDeliverable}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-gray-100/50">
                        <span className="text-[9px] text-gray-400 font-bold">
                          ⏱️ {task.estimatedHours}h
                        </span>
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                          task.status === 'Done'
                            ? 'bg-green-100 text-green-700'
                            : task.status === 'In Progress'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {task.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Details for Selected Day in Month View
  const renderSelectedDayDetails = () => {
    if (!selectedDayStr) return null;
    const dayTasks = getTasksForDate(selectedDayStr);
    const dateObj = new Date(selectedDayStr);
    const titleStr = dateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    return (
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm space-y-4 animate-fadeIn">
        <div className="flex justify-between items-center border-b border-gray-100 pb-3">
          <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
            <span>📅</span> Tasks Due on {titleStr}
          </h4>
          <span className="text-xs bg-purple-50 text-purple-700 font-bold px-2.5 py-0.5 rounded-full border border-purple-150">
            {dayTasks.length} tasks
          </span>
        </div>

        {dayTasks.length === 0 ? (
          <p className="text-xs text-gray-400 italic py-2">No tasks due on this day.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {dayTasks.map(task => (
              <div
                key={task.id}
                className={`p-4 rounded-xl border transition shadow-sm hover:shadow-md flex flex-col justify-between min-h-[120px] ${
                  task.status === 'Done'
                    ? 'bg-green-50/30 border-green-150'
                    : task.status === 'In Progress'
                    ? 'bg-amber-50/60 border-amber-150'
                    : 'bg-gray-50/60 border-gray-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5 min-w-0 max-w-[150px]">
                      {clientName(task.moduleId) && (
                        <span className="text-[9px] font-bold text-purple-400/90 uppercase tracking-wider truncate">
                          {clientName(task.moduleId)}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100 truncate max-w-full" title={moduleName(task.moduleId)}>
                        {moduleName(task.moduleId)}
                      </span>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                      task.status === 'Done'
                        ? 'bg-green-50 text-green-700 border-green-100'
                        : task.status === 'In Progress'
                        ? 'bg-amber-50 text-amber-700 border-amber-100'
                        : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}>
                      {task.status}
                    </span>
                  </div>
                  <h5 className="font-bold text-gray-800 text-sm mt-2">{task.subDeliverable}</h5>
                </div>

                <div className="mt-4 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span>Estimated effort: <strong>{task.estimatedHours} hrs</strong></span>
                  {task.reworkCount && task.reworkCount > 0 ? (
                    <span className="text-[10px] bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded font-bold animate-pulse">
                      🔄 Rework Needed
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Calendar Controls */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
        {/* Title / Period */}
        <div className="flex items-center gap-3">
          <h3 className="font-bold text-gray-800 text-base">
            {view === 'month' ? monthName : `Week of ${weekStartStr} – ${weekEndStr}`}
          </h3>
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg overflow-hidden shadow-sm p-0.5 bg-gray-50/50">
            <button
              onClick={handlePrev}
              className="p-1 px-2.5 hover:bg-white text-gray-600 rounded-md transition font-bold text-sm"
              title="Previous"
            >
              ←
            </button>
            <button
              onClick={handleToday}
              className="p-1 px-3 hover:bg-white text-gray-700 rounded-md transition text-xs font-bold"
            >
              Today
            </button>
            <button
              onClick={handleNext}
              className="p-1 px-2.5 hover:bg-white text-gray-600 rounded-md transition font-bold text-sm"
              title="Next"
            >
              →
            </button>
          </div>
        </div>

        {/* View toggles */}
        <div className="flex items-center gap-2 border border-gray-200 rounded-lg p-0.5 shadow-sm bg-gray-50/50">
          {[
            { key: 'month', label: '🗓️ Monthly View' },
            { key: 'week', label: '📅 Weekly View' },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setView(t.key as typeof view)}
              className={`text-xs px-3 py-1.5 rounded-md font-semibold transition ${
                view === t.key
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main calendar grid */}
      {view === 'month' ? renderMonthView() : renderWeekView()}

      {/* Side Details (only in month view) */}
      {view === 'month' && renderSelectedDayDetails()}
    </div>
  );
};

// ─── Daily Time Logs tab ──────────────────────────────────────────────────────

const TimeLogsTab: React.FC<{
  timeLogs: TimeLog[];
  tasks: Task[];
  modules: Module[];
  clientFilter: string;
  moduleFilter: string;
  onRefresh: () => void;
}> = ({ timeLogs, tasks, modules, clientFilter, moduleFilter, onRefresh }) => {
  const [period, setPeriod] = useState<'all' | 'week' | 'month'>('all');
  const [baseDate, setBaseDate] = useState<Date>(new Date());

  const getWeekRange = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday starting week
    const start = new Date(d.setDate(diff));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  };

  const getMonthRange = (date: Date) => {
    const start = new Date(date.getFullYear(), date.getMonth(), 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  };

  const formatWeekRange = (date: Date) => {
    const { start, end } = getWeekRange(date);
    const startStr = start.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    const endStr = end.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${startStr} – ${endStr}`;
  };

  const formatMonth = (date: Date) => {
    return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  const handlePrevRange = () => {
    setBaseDate(prev => {
      const d = new Date(prev);
      if (period === 'week') {
        d.setDate(d.getDate() - 7);
      } else {
        d.setMonth(d.getMonth() - 1);
      }
      return d;
    });
  };

  const handleNextRange = () => {
    setBaseDate(prev => {
      const d = new Date(prev);
      if (period === 'week') {
        d.setDate(d.getDate() + 7);
      } else {
        d.setMonth(d.getMonth() + 1);
      }
      return d;
    });
  };

  const allRows = React.useMemo(() => {
    const rows: any[] = [];
    timeLogs.forEach(log => {
      log.entries.forEach(entry => {
        const isAdHoc = entry.taskId === 'ad-hoc';
        const task = tasks.find(t => t.id === entry.taskId);
        const module = task ? modules.find(m => m.id === task.moduleId) : null;

        rows.push({
          date: log.date,
          client: isAdHoc ? 'Internal' : (module?.client ?? '—'),
          moduleId: isAdHoc ? 'P000' : (module?.id ?? '—'),
          moduleName: isAdHoc ? 'Internal / Non-Project' : (module?.name ?? '—'),
          contentType: isAdHoc ? 'Internal' : (module?.contentType ?? '—'),
          deliverable: isAdHoc ? 'Meetings & Ad Hoc Work' : (task?.deliverable ?? '—'),
          subDeliverable: isAdHoc ? (entry.remarks || 'Daily standup call') : (task?.subDeliverable ?? '—'),
          hours: entry.hours,
          comments: isAdHoc ? (entry.remarks || 'Daily standup call') : (entry.remarks || log.notes || '—'),
        });
      });
    });
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [timeLogs, tasks, modules]);

  const filteredRows = React.useMemo(() => {
    let rows = allRows;
    if (period === 'week') {
      const { start, end } = getWeekRange(baseDate);
      rows = rows.filter(row => {
        const t = new Date(row.date).getTime();
        return t >= start.getTime() && t <= end.getTime();
      });
    } else if (period === 'month') {
      const { start, end } = getMonthRange(baseDate);
      rows = rows.filter(row => {
        const t = new Date(row.date).getTime();
        return t >= start.getTime() && t <= end.getTime();
      });
    }

    if (clientFilter) {
      rows = rows.filter(row => row.client.toLowerCase().includes(clientFilter.toLowerCase()));
    }

    if (moduleFilter) {
      rows = rows.filter(row => 
        row.moduleName.toLowerCase().includes(moduleFilter.toLowerCase()) ||
        row.subDeliverable.toLowerCase().includes(moduleFilter.toLowerCase())
      );
    }

    return rows;
  }, [allRows, period, baseDate, clientFilter, moduleFilter]);
// ─── KPI Calculations ──────────────────────────────────────

  const totalHours = filteredRows.reduce(
    (sum, row) => sum + row.hours,
    0
  );

  const meetingHours = filteredRows
    .filter(row => row.deliverable === 'Meetings & Ad Hoc Work')
    .reduce((sum, row) => sum + row.hours, 0);

  const projectHours = totalHours - meetingHours;

  const totalEntries = filteredRows.length;
  const formatDateString = (dateStr: string) => {
    if (!dateStr) return '—';
    const clean = dateStr.slice(0, 10);
    const parts = clean.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const month = Number(parts[1]);
      const day = Number(parts[2]);
      if (!isNaN(month) && !isNaN(day)) {
        return `${month}/${day}/${year}`;
      }
    }
    return dateStr;
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Project ID', 'Project Name', 'Content Type', 'Deliverable', 'Sub Deliverable', 'Hours Logged', 'Comments (If Any)'];
    const csvRows = [headers.join(',')];

    filteredRows.forEach(row => {
      const formattedDate = formatDateString(row.date);

      const line = [
        formattedDate,
        `"${row.moduleId.replace(/"/g, '""')}"`,
        `"${row.moduleName.replace(/"/g, '""')}"`,
        `"${row.contentType.replace(/"/g, '""')}"`,
        `"${row.deliverable.replace(/"/g, '""')}"`,
        `"${row.subDeliverable.replace(/"/g, '""')}"`,
        row.hours,
        `"${(row.comments || '').replace(/"/g, '""')}"`,
      ];
      csvRows.push(line.join(','));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Daily_Logs_${period}_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Total Hours */}
        <div className="bg-white rounded-xl border border-purple-100 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Total Hours
          </p>

          <p className="text-3xl font-bold text-purple-600 mt-3">
            {totalHours.toFixed(1)}h
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Logged in selected period
          </p>
        </div>

        {/* Project Hours */}
        <div className="bg-white rounded-xl border border-green-100 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Project Hours
          </p>

          <p className="text-3xl font-bold text-green-600 mt-3">
            {projectHours.toFixed(1)}h
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Client work
          </p>
        </div>

        {/* Meetings */}
        <div className="bg-white rounded-xl border border-orange-100 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Meetings & Ad Hoc
          </p>

          <p className="text-3xl font-bold text-orange-600 mt-3">
            {meetingHours.toFixed(1)}h
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Internal work
          </p>
        </div>

        {/* Entries */}
        <div className="bg-white rounded-xl border border-blue-100 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Entries Logged
          </p>

          <p className="text-3xl font-bold text-blue-600 mt-3">
            {totalEntries}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Individual log entries
          </p>
        </div>

      </div>


      {/* Controls */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Segmented Filter */}
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg overflow-hidden shadow-sm p-0.5 bg-gray-50/50">
            {[
              { key: 'all', label: 'All Logs' },
              { key: 'week', label: 'Weekly' },
              { key: 'month', label: 'Monthly' }
            ].map(p => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key as any)}
                className={`text-xs px-3.5 py-1.5 rounded-md font-semibold transition ${
                  period === p.key
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Navigation for week/month */}
          {period !== 'all' && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 border border-gray-200 rounded-lg overflow-hidden shadow-sm p-0.5 bg-gray-50/50">
                <button
                  onClick={handlePrevRange}
                  className="p-1 px-2 hover:bg-white text-gray-600 rounded-md transition font-bold text-xs"
                >
                  ←
                </button>
                <button
                  onClick={() => setBaseDate(new Date())}
                  className="p-1 px-2.5 hover:bg-white text-gray-700 rounded-md transition text-[10px] font-bold"
                >
                  Current
                </button>
                <button
                  onClick={handleNextRange}
                  className="p-1 px-2 hover:bg-white text-gray-600 rounded-md transition font-bold text-xs"
                >
                  →
                </button>
              </div>
              <span className="text-xs font-bold text-gray-700">
                {period === 'week' ? formatWeekRange(baseDate) : formatMonth(baseDate)}
              </span>
            </div>
          )}
        </div>

        {/* Action Button */}
        <button
          onClick={handleExportCSV}
          className="text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 px-3.5 py-2 rounded-lg shadow-sm hover:bg-purple-100 transition flex items-center gap-1.5"
        >
          <span>📥</span> Download CSV / Excel
        </button>
      </div>

      {/* Grid Table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50/80 font-bold">
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Client</th>
              <th className="text-left px-4 py-3">Project Name</th>
              <th className="text-left px-4 py-3">Content Type</th>
              <th className="text-left px-4 py-3">Deliverable</th>
              <th className="text-left px-4 py-3">Sub Deliverable</th>
              <th className="text-left px-4 py-3 text-center">Hours Logged</th>
              <th className="text-left px-4 py-3">Comments (If Any)</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row, idx) => {
              const formattedDate = formatDateString(row.date);
              return (
                <tr key={idx} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/30 text-xs">
                  <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">{formattedDate}</td>
                  <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">{row.client}</td>
                  <td className="px-4 py-3 text-gray-800 font-semibold">{row.moduleName}</td>
                  <td className="px-4 py-3 text-gray-500">{row.contentType}</td>
                  <td className="px-4 py-3 text-gray-600">{row.deliverable}</td>
                  <td className="px-4 py-3 text-gray-800 font-medium">{row.subDeliverable}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="bg-purple-50 text-purple-700 border border-purple-100 font-bold px-2.5 py-0.5 rounded shadow-sm">
                      {row.hours.toFixed(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 max-w-xs truncate" title={row.comments}>
                    {row.comments}
                  </td>
                </tr>
              );
            })}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={9} className="text-center py-12 text-gray-400 italic">
                  No log entries found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ─── MyTasks page ─────────────────────────────────────────────────────────────

interface MyTasksProps {
  defaultTab?: 'tasks' | 'submissions' | 'calendar' | 'timelogs';
}

const MyTasks: React.FC<MyTasksProps> = ({ defaultTab = 'tasks' }) => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loggedHoursMap, setLoggedHoursMap] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<'tasks' | 'submissions' | 'calendar' | 'timelogs'>(defaultTab);
  const [selectedDashboardDate, setSelectedDashboardDate] = useState(todayStr);
  const [showDailyBreakdownModal, setShowDailyBreakdownModal] = useState(false);
  const [clientFilter, setClientFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');

  // Sync tab state when defaultTab prop changes (e.g. when clicked in the sidebar menu)
  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  const load = async () => {
    if (!user) return;
    const [t, p, s, logs] = await Promise.all([
      api.getTasks({ userId: user.id }),
      api.getModules(),
      api.getSubmissions({ userId: user.id }),
      api.getTimeLogs({ userId: user.id })
    ]);
    setTasks(t);
    setModules(p);
    setSubmissions(s);
    
    // Map task id to logged hours
    const hrMap: Record<string, number> = {};
    logs.forEach(log => {
      log.entries.forEach(e => {
        hrMap[e.taskId] = (hrMap[e.taskId] ?? 0) + e.hours;
      });
    });
    setLoggedHoursMap(hrMap);
    setTimeLogs(logs);
  };

  useEffect(() => { load(); }, [user]);

  // // Performance calculations
  // const totalTasks = tasks.length;
  // const completedTasks = tasks.filter(t => t.status === 'Done').length;
  // const scores = submissions.filter(s => s.qaScore != null).map(s => s.qaScore as number);
  // const avgQuality = scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : 0;
  // const totalReworks = tasks.reduce((sum, t) => sum + (t.reworkCount ?? 0), 0);
  
  // const totalEstHours = tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
  // const totalLoggedHours = Object.values(loggedHoursMap).reduce((a, b) => a + b, 0);
// ─── Dashboard KPI Calculations ─────────────────────────────

// Today's focus = tasks due today or overdue and not completed
  const todayFocusCount = tasks.filter(
    t => t.status !== 'Done' && t.dueDate === todayStr
  ).length;

  // Overdue tasks
  const overdueCount = tasks.filter(
    t => t.status !== 'Done' && t.dueDate < todayStr
  ).length;

  // Items waiting for QA
  const pendingReviewCount = submissions.filter(
    s => s.qaStatus === 'Pending' || s.qaStatus === 'In Review'
  ).length;

  // Today's logged hours
  const todayLog = timeLogs.find(l => l.date === todayStr);

  const projectHoursToday =
    todayLog?.entries
      .filter(e => e.taskId !== 'ad-hoc')
      .reduce((sum, e) => sum + e.hours, 0) ?? 0;

  const meetingHoursToday =
    todayLog?.entries
      .filter(e => e.taskId === 'ad-hoc')
      .reduce((sum, e) => sum + e.hours, 0) ?? 0;

  const totalHoursToday = projectHoursToday + meetingHoursToday;

  // Daily Log Summary logic
  const selectedLog = timeLogs.find(l => l.date === selectedDashboardDate);
  const selectedDayTotalHours = selectedLog ? selectedLog.entries.reduce((sum, e) => sum + e.hours, 0) : 0;
  const moduleName = (id: string) => modules.find(p => p.id === id)?.name ?? id;
  const clientName = (id: string) => modules.find(p => p.id === id)?.client ?? '';

  const filteredTasks = tasks.filter(t => {
    const m = modules.find(x => x.id === t.moduleId);
    if (clientFilter) {
      const cName = (m?.client ?? '').toLowerCase();
      if (!cName.includes(clientFilter.toLowerCase())) return false;
    }
    if (moduleFilter) {
      const mName = (m?.name ?? '').toLowerCase();
      const subD = t.subDeliverable.toLowerCase();
      const deliv = t.deliverable.toLowerCase();
      if (!mName.includes(moduleFilter.toLowerCase()) && 
          !subD.includes(moduleFilter.toLowerCase()) && 
          !deliv.includes(moduleFilter.toLowerCase())) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-6">

      {/* Personal Performance Dashboard */}
      {tab === 'tasks' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-blue-100 p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              🔥 Due Today
            </p>

            <p className="text-3xl font-bold text-blue-600 mt-3">
              {todayFocusCount}
            </p>

            <p className="text-xs text-gray-500 mt-1">
              Due today
            </p>
          </div>
          <div
          onClick={() => setShowDailyBreakdownModal(true)}
          className="bg-white rounded-xl border border-purple-100 p-4 shadow-sm cursor-pointer hover:border-purple-300 hover:shadow-md transition"
        >
          <div className="flex justify-between items-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              ⏰ Hours Today
            </p>

            <span className="text-xs text-purple-500">
              {totalHoursToday}/8h
            </span>
          </div>

          <p className="text-3xl font-bold text-purple-600 mt-3">
            {totalHoursToday}h
          </p>

          <div className="mt-3">
            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  totalHoursToday > 8 ? 'bg-red-500' : 'bg-purple-600'
                }`}
                style={{
                  width: `${Math.min((totalHoursToday / 8) * 100, 100)}%`
                }}
              />
            </div>
          </div>

          <div className="flex justify-between text-xs text-gray-500 mt-3">
            <span>Project {projectHoursToday}h</span>
            <span>Meetings {meetingHoursToday}h</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-amber-100 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            📦 Pending Review
          </p>

          <p className="text-3xl font-bold text-amber-600 mt-3">
            {pendingReviewCount}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Waiting for QA review
          </p>
        </div>
        <div className="bg-white rounded-xl border border-red-100 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            🚨 Overdue
          </p>

          <p className={`text-3xl font-bold mt-3 ${
            overdueCount > 0 ? 'text-red-600' : 'text-green-600'
          }`}>
            {overdueCount}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            Tasks requiring attention
          </p>
        </div>

        </div>
      )}

      {/* Filters under the dashboard boxes */}
      {tab !== 'submissions' && tab !== 'calendar' && (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 font-medium">Client:</span>
            <input
              type="text"
              placeholder="Filter by client..."
              value={clientFilter}
              onChange={e => setClientFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white w-48"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 font-medium">Module:</span>
            <input
              type="text"
              placeholder="Search module name..."
              value={moduleFilter}
              onChange={e => setModuleFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white w-64"
            />
          </div>
        </div>
      )}

      {showDailyBreakdownModal && createPortal(
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h3 className="font-bold text-gray-800">Daily Log Details <span className="text-purple-600 ml-1">({selectedDashboardDate})</span></h3>
              <button onClick={() => setShowDailyBreakdownModal(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
            </div>
            <div className="px-5 py-4 flex-1 overflow-y-auto space-y-3">
              {selectedLog && selectedLog.entries.length > 0 ? (
                selectedLog.entries.map((entry, idx) => {
                  const t = tasks.find(x => x.id === entry.taskId);
                  const isAdHoc = entry.taskId === 'ad-hoc';
                  return (
                    <div key={idx} className="bg-white border border-gray-100 rounded-lg p-3 flex justify-between items-start shadow-sm">
                      <div className="min-w-0 pr-2">
                        {!isAdHoc && t && clientName(t.moduleId) && (
                          <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider truncate mb-0.5">{clientName(t.moduleId)}</p>
                        )}
                        <p className={`text-xs font-bold truncate ${isAdHoc ? 'text-gray-500' : 'text-purple-700'}`}>
                          {isAdHoc ? 'Internal / Non-Project' : t ? moduleName(t.moduleId) : 'Unknown Module'}
                        </p>
                        <p className="text-sm font-bold text-gray-800 mt-1">
                          {isAdHoc ? (entry.remarks || 'Meetings & Ad Hoc Work') : t ? t.subDeliverable : 'Unknown Task'}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 px-2 py-1 rounded shadow-sm whitespace-nowrap">
                        {entry.hours}h
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-gray-400 italic text-center py-8">No hours logged on this date.</p>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {tab === 'tasks' ? (
        <TasksTab 
          tasks={filteredTasks} 
          modules={modules} 
          loggedHoursMap={loggedHoursMap}
          submissions={submissions}
          timeLogs={timeLogs}
          onRefresh={load} 
        />
      ) : tab === 'submissions' ? (
        <SubmissionsTab 
          tasks={filteredTasks} 
          modules={modules} 
          submissions={submissions}
          onRefresh={load} 
        />
      ) : tab === 'calendar' ? (
        <CalendarTab 
          tasks={filteredTasks}
          modules={modules}
        />
      ) : (
        <TimeLogsTab
          timeLogs={timeLogs}
          tasks={tasks}
          modules={modules}
          clientFilter={clientFilter}
          moduleFilter={moduleFilter}
          onRefresh={load}
        />
      )}
    </div>
  );
};

export default MyTasks;

