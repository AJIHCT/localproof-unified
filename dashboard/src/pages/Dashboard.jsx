import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import StatCard from '../components/StatCard';

export default function Dashboard() {
  const { businessId } = useAuth();
  const [stats, setStats] = useState(null);
  const [leaders, setLeaders] = useState([]);

  useEffect(() => {
    if (!businessId) return;
    api(`/api/businesses/${businessId}/stats`).then(setStats).catch(console.error);
    api(`/api/points/leaderboard/${businessId}`).then(setLeaders).catch(console.error);
  }, [businessId]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Customers" value={stats?.totalCustomers} />
        <StatCard label="Check-ins" value={stats?.totalCheckins} />
        <StatCard label="Shares" value={stats?.totalShares} />
        <StatCard label="Redemptions" value={stats?.totalRedemptions} />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Top Customers</h2>
        {leaders.length === 0 ? (
          <p className="text-gray-400 text-sm">No customer data yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2 font-medium">#</th>
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Points Earned</th>
                <th className="pb-2 font-medium">Check-ins</th>
              </tr>
            </thead>
            <tbody>
              {leaders.slice(0, 5).map((row, i) => (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="py-2 text-gray-400">{i + 1}</td>
                  <td className="py-2 text-gray-900">{row.users?.name || row.users?.email || '—'}</td>
                  <td className="py-2 text-gray-700">{row.total_points_earned}</td>
                  <td className="py-2 text-gray-700">{row.total_checkins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
