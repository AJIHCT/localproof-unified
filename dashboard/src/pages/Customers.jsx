import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function Customers() {
  const { businessId } = useAuth();
  const [customers, setCustomers] = useState([]);

  useEffect(() => {
    if (!businessId) return;
    api(`/api/points/leaderboard/${businessId}`).then(setCustomers).catch(console.error);
  }, [businessId]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Customers</h1>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b bg-gray-50">
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Points Balance</th>
              <th className="px-4 py-3 font-medium">Total Earned</th>
              <th className="px-4 py-3 font-medium">Check-ins</th>
              <th className="px-4 py-3 font-medium">Shares</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c, i) => (
              <tr key={c.id} className="border-b last:border-0">
                <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                <td className="px-4 py-3 text-gray-900 font-medium">{c.users?.name || '—'}</td>
                <td className="px-4 py-3 text-gray-600">{c.users?.email || '—'}</td>
                <td className="px-4 py-3 text-gray-700">{c.points_balance}</td>
                <td className="px-4 py-3 text-gray-700 font-medium">{c.total_points_earned}</td>
                <td className="px-4 py-3 text-gray-600">{c.total_checkins}</td>
                <td className="px-4 py-3 text-gray-600">{c.total_shares}</td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-400">No customers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
