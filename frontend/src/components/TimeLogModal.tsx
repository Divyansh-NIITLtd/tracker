import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { TimeLog, TimeLogEntry } from '../types';

const today = new Date().toISOString().slice(0, 10);

const TimeLogModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth();
  const [existing, setExisting] = useState<TimeLog | null>(null);
  const [adHocHours, setAdHocHours] = useState<number | ''>('');
  const [adHocRemarks, setAdHocRemarks] = useState('');
  const [globalNotes, setGlobalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api.getTimeLogs({ userId: user.id, date: today }).then(logs => {
      if (logs.length) {
        const log = logs[0];
        setExisting(log);
        setGlobalNotes(log.notes ?? '');
        const adHocEntry = log.entries.find(e => e.taskId === 'ad-hoc');
        if (adHocEntry) {
          setAdHocHours(adHocEntry.hours);
          setAdHocRemarks(adHocEntry.remarks ?? '');
        }
      }
    });
  }, [user]);

  const handleSubmit = async () => {
    if (!user) return;
    setErrorMsg(null);
    setSaving(true);
    
    // Preserve existing task logs, only update ad-hoc
    const payloadEntries = existing ? [...existing.entries.filter(e => e.taskId !== 'ad-hoc')] : [];
    if (typeof adHocHours === 'number' && adHocHours > 0) {
      payloadEntries.push({ taskId: 'ad-hoc', hours: adHocHours, remarks: adHocRemarks || undefined });
    }
    
    const payload = { userId: user.id, date: today, entries: payloadEntries, notes: globalNotes };
    try {
      if (existing) await api.updateTimeLog(existing.id, payload);
      else await api.saveTimeLog(payload);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const totalOtherTasksLogged = existing ? existing.entries.filter(e => e.taskId !== 'ad-hoc').reduce((sum, e) => sum + e.hours, 0) : 0;
  const currentAdHoc = typeof adHocHours === 'number' ? adHocHours : 0;
  const totalLogged = totalOtherTasksLogged + currentAdHoc;

  return createPortal(
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-800">Log Meetings &amp; Ad-Hoc Work</h2>
            <p className={`text-xs mt-0.5 ${totalLogged > 8 ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
              {today} &middot; {totalLogged}h total logged today {totalLogged > 8 && '(Maximum 8h allowed)'}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div className="bg-red-50 text-red-700 px-6 py-2 text-xs border-b border-red-100">
            {errorMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-auto p-6 space-y-5">
          {totalOtherTasksLogged > 0 && (
            <div className="bg-purple-50 text-purple-700 px-3 py-2 rounded-lg text-xs font-medium border border-purple-100">
              You already have {totalOtherTasksLogged}h logged against project tasks today.
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Hours Spent (Meetings, Admin, etc.)</label>
              <div className="flex items-center gap-2">
                <input
                  type="number" min={0} step={0.5}
                  value={adHocHours}
                  onChange={e => setAdHocHours(parseFloat(e.target.value) || '')}
                  className="w-24 border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400"
                  placeholder="0.0"
                />
                <span className="text-sm text-gray-500">hours</span>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Remarks / Details</label>
              <input
                type="text"
                value={adHocRemarks}
                onChange={e => setAdHocRemarks(e.target.value)}
                placeholder="What did you work on? (e.g. Team Sync, Org Training)"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400"
              />
            </div>
          </div>

          <hr className="border-gray-100" />

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Overall Daily Notes (optional)</label>
            <textarea 
              rows={2} 
              value={globalNotes} 
              onChange={e => setGlobalNotes(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400"
              placeholder="Anything to flag for today..." 
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50">
          <button onClick={onClose} className="text-sm text-gray-600 px-4 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={saving || totalLogged > 8 || (typeof adHocHours === 'number' && adHocHours < 0)}
            className="text-sm bg-purple-600 text-white px-5 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-60 transition shadow-sm shadow-purple-600/20 font-medium"
          >
            {saving ? 'Saving...' : 'Save Time Log'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TimeLogModal;
