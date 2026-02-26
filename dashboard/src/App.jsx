import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Posts from './pages/Posts';
import Rewards from './pages/Rewards';
import Checkins from './pages/Checkins';
import Customers from './pages/Customers';
import Redemptions from './pages/Redemptions';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="posts" element={<Posts />} />
          <Route path="rewards" element={<Rewards />} />
          <Route path="checkins" element={<Checkins />} />
          <Route path="customers" element={<Customers />} />
          <Route path="redemptions" element={<Redemptions />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
