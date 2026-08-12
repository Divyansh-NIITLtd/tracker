import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Module, Submission, User, canUserEditModule } from '../types';
import { useAuth } from '../context/AuthContext';

const QA_STATUS_OPTIONS: Submission['qaStatus'][] = ['Pending', 'In Review', 'Approved', 'Changes Required'];

const QA_STATUS_COLOR: Record<string, string> = {
  'Pending': 'bg-yellow-100 text-yellow-700',
  'In Review': 'bg-blue-100 text-blue-700',
  'Approved': 'bg-green-100 text-green-700',
  'Changes Required': 'bg-red-100 text-red-700',
};

interface ReviewState {
  qaStatus: Submission['qaStatus'];
  qaScore: number;
  qaFeedback: string;
}

const QualityReview: React.FC = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [reviewState, setReviewState] = useState<Record<string, ReviewState>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = async () => {
    const [subs, p, u] = await Promise.all([api.getSubmissions(), api.getModules(), api.getUsers()]);
    setSubmissions(subs);
    setModules(p);
    setUsers(u);
    const init: Record<string, ReviewState> = {};
    subs.forEach(s => {
      init[s.id] = {
        qaStatus: s.qaStatus,
        qaScore: s.qaScore ?? 0,
        qaFeedback: s.qaFeedback ?? '',
      };
    });
    setReviewState(init);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (subId: string) => {
    const state = reviewState[subId];
    if (!state) return;

    if (['Approved', 'Changes Required'].includes(state.qaStatus)) {
      if (state.qaScore < 1 || state.qaScore > 10) {
        alert('Mandatory Requirement: Please provide a valid Quality Score (1-10) before completing the review.');
        return;
      }
      if (!state.qaFeedback.trim()) {
        alert('Mandatory Requirement: Written feedback assessment is required for completing the review.');
        return;
      }
    }

    setSaving(subId);
    try {
      await api.updateSubmission(subId, {
        qaStatus: state.qaStatus,
        qaScore: state.qaScore || undefined,
        qaFeedback: state.qaFeedback || undefined,
      });
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to update review');
    } finally {
      setSaving(null);
    }
  };

  const moduleName = (id: string) => modules.find(p => p.id === id)?.name ?? id;
  const userName = (id: string) => users.find(u => u.id === id)?.name ?? id;

  const relevantSubmissions = submissions.filter(s => {
    const mod = modules.find(m => m.id === s.moduleId);
    return canUserEditModule(mod, user);
  });

  const pending = relevantSubmissions.filter(s => s.qaStatus === 'Pending' || s.qaStatus === 'In Review');
  const completed = relevantSubmissions.filter(s => s.qaStatus === 'Approved' || s.qaStatus === 'Changes Required');

  const SubmissionRow: React.FC<{ sub: Submission; readOnly?: boolean }> = ({ sub, readOnly }) => {
    const state = reviewState[sub.id];
    if (!state) return null;
    const mod = modules.find(m => m.id === sub.moduleId);
    const isEditable = !readOnly && canUserEditModule(mod, user);
    return (
      <tr className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 align-top">
        {/* Deliverable info */}
        <td className="px-4 py-3">
          <p className="font-medium text-sm text-gray-800">{sub.subDeliverable}</p>
          <p className="text-xs text-gray-400">{sub.deliverable}</p>
        </td>

        {/* Module */}
        <td className="px-4 py-3">
          <p className="text-sm text-gray-600">{moduleName(sub.moduleId)}</p>
          <p className="text-xs text-gray-400 mt-0.5">{modules.find(p => p.id === sub.moduleId)?.client}</p>
        </td>

        {/* Submitted by + file */}
        <td className="px-4 py-3">
          <p className="text-sm text-gray-700">{userName(sub.userId)}</p>
          <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
            <span>📎</span> {sub.fileName}
          </p>
          {sub.notes && <p className="text-xs text-gray-400 italic mt-0.5">"{sub.notes}"</p>}
        </td>

        {/* Submitted on */}
        <td className="px-4 py-3 text-xs text-gray-400">{sub.submittedAt.slice(0, 10)}</td>

        {/* QA Status */}
        <td className="px-4 py-3">
          {!isEditable ? (
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${QA_STATUS_COLOR[sub.qaStatus]}`}>
              {sub.qaStatus}
            </span>
          ) : (
            <select
              value={state.qaStatus}
              onChange={e => setReviewState(prev => ({ ...prev, [sub.id]: { ...prev[sub.id], qaStatus: e.target.value as Submission['qaStatus'] } }))}
              className={`text-xs px-2 py-1 rounded-full border-0 font-medium cursor-pointer ${QA_STATUS_COLOR[state.qaStatus]}`}
            >
              {QA_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
        </td>

        {/* Score */}
        <td className="px-4 py-3">
          {!isEditable ? (
            <span className={`text-sm font-bold ${sub.qaScore ? 'text-purple-600' : 'text-gray-300'}`}>
              {sub.qaScore ? `${sub.qaScore}/10` : '—'}
            </span>
          ) : (
            <input
              type="number" min={1} max={10} placeholder="1–10"
              value={state.qaScore || ''}
              onChange={e => setReviewState(prev => ({ ...prev, [sub.id]: { ...prev[sub.id], qaScore: Number(e.target.value) } }))}
              className="w-16 border border-gray-200 rounded px-2 py-1 text-sm"
            />
          )}
        </td>

        {/* Feedback */}
        <td className="px-4 py-3">
          {!isEditable ? (
            <span className="text-xs text-gray-500">{sub.qaFeedback ?? '—'}</span>
          ) : (
            <input
              type="text" placeholder="Add feedback…"
              value={state.qaFeedback}
              onChange={e => setReviewState(prev => ({ ...prev, [sub.id]: { ...prev[sub.id], qaFeedback: e.target.value } }))}
              className="w-40 border border-gray-200 rounded px-2 py-1 text-xs"
            />
          )}
        </td>

        {/* Action */}
        <td className="px-4 py-3">
          {isEditable && (
            <button
              onClick={() => handleSave(sub.id)}
              disabled={saving === sub.id}
              className="text-xs bg-purple-600 text-white px-3 py-1.5 rounded hover:bg-purple-700 disabled:opacity-60"
            >
              {saving === sub.id ? '…' : 'Save'}
            </button>
          )}
        </td>
      </tr>
    );
  };

  const thead = (
    <thead>
      <tr className="text-xs text-gray-400 bg-gray-50 border-b border-gray-100">
        <th className="text-left px-4 py-3">Deliverable</th>
        <th className="text-left px-4 py-3">Module</th>
        <th className="text-left px-4 py-3">Submitted By</th>
        <th className="text-left px-4 py-3">Date</th>
        <th className="text-left px-4 py-3">QA Status</th>
        <th className="text-left px-4 py-3">Score</th>
        <th className="text-left px-4 py-3">Feedback</th>
        <th className="px-4 py-3" />
      </tr>
    </thead>
  );

  return (
    <div className="space-y-6">


      {/* Pending / In Review */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-sm font-semibold text-gray-700">Pending QA</h2>
          {pending.length > 0 && (
            <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">{pending.length}</span>
          )}
        </div>
        {pending.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-center text-gray-400 text-sm">
            No submissions pending review.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              {thead}
              <tbody>{pending.map(s => <SubmissionRow key={s.id} sub={s} />)}</tbody>
            </table>
          </div>
        )}
      </div>

      {/* Completed */}
      {completed.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Reviewed ({completed.length})</h2>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden opacity-75">
            <table className="w-full text-sm">
              {thead}
              <tbody>{completed.map(s => <SubmissionRow key={s.id} sub={s} readOnly />)}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default QualityReview;
