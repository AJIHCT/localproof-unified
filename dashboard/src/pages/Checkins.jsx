import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function Checkins() {
  const { businessId } = useAuth();
  const [checkins, setCheckins] = useState([]);

  useEffect(() => {
    if (!businessId) return;
    api(`/api/checkins/business/${businessId}`).then(setCheckins).catch(console.error);
  }, [businessId]);

  const fmt = (d) => new Date(d).toLocaleString();

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Check-ins</h1>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b bg-gray-50">
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Points</th>
              <th className="px-4 py-3 font-medium">Distance</th>
              <th className="px-4 py-3 font-medium">Rating</th>
              <th className="px-4 py-3 font-medium">Comment</th>
            </tr>
          </thead>
          <tbody>
            {checkins.map((c) => (
              <tr key={c.id} className="border-b last:border-0">
                <td className="px-4 py-3 text-gray-900">{c.users?.name || '—'}</td>
                <td className="px-4 py-3 text-gray-600">{fmt(c.created_at)}</td>
                <td className="px-4 py-3 text-gray-600">{c.points_awarded}</td>
                <td className="px-4 py-3 text-gray-600">{c.distance_meters ? `${Math.round(c.distance_meters)}m` : '—'}</td>
                <td className="px-4 py-3 text-gray-600">{c.rating || '—'}</td>
                <td className="px-4 py-3 text-gray-500 max-w-xs truncate">{c.comment || '—'}</td>
              </tr>
            ))}
            {checkins.length === 0 && (
              <tr><td colSpan="6" className="px-4 py-8 text-center text-gray-400">No check-ins yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
