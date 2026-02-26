import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function Redemptions() {
  const { businessId } = useAuth();
  const [redemptions, setRedemptions] = useState([]);

  const load = () => {
    if (!businessId) return;
    api(`/api/redemptions/business/${businessId}`).then(setRedemptions).catch(console.error);
  };

  useEffect(load, [businessId]);

  const markUsed = async (id) => {
    try {
      await api(`/api/redemptions/${id}/use`, { method: 'PUT' });
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  const fmt = (d) => d ? new Date(d).toLocaleString() : '—';

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Redemptions</h1>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b bg-gray-50">
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Reward</th>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Points</th>
              <th className="px-4 py-3 font-medium">Redeemed</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {redemptions.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="px-4 py-3 text-gray-900">{r.users?.name || '—'}</td>
                <td className="px-4 py-3 text-gray-700">{r.rewards?.name || '—'}</td>
                <td className="px-4 py-3 font-mono text-gray-600">{r.code}</td>
                <td className="px-4 py-3 text-gray-600">{r.points_spent}</td>
                <td className="px-4 py-3 text-gray-600">{fmt(r.redeemed_at)}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                    r.status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                  }`}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {r.status === 'active' && (
                    <button onClick={() => markUsed(r.id)} className="text-indigo-600 hover:underline cursor-pointer">
                      Mark as Used
                    </button>
                  )}
                  {r.status === 'used' && (
                    <span className="text-gray-400 text-xs">{fmt(r.used_at)}</span>
                  )}
                </td>
              </tr>
            ))}
            {redemptions.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-400">No redemptions yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
