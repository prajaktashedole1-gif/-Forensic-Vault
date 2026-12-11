import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Cases from './pages/Cases';
import CaseDetail from './pages/CaseDetail';
import CaseForm from './pages/CaseForm';
import Evidence from './pages/Evidence';
import EvidenceDetail from './pages/EvidenceDetail';
import EvidenceUpload from './pages/EvidenceUpload';
import AuditLogs from './pages/AuditLogs';
import Users from './pages/Users';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import CaseRelationships from './pages/CaseRelationships';
import Assistant from './pages/Assistant';
import Backup from './pages/Backup';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen bg-[#0a0e1a]"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  return user ? children : <Navigate to="/login" />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="cases" element={<Cases />} />
        <Route path="cases/new" element={<CaseForm />} />
        <Route path="cases/:id" element={<CaseDetail />} />
        <Route path="cases/:id/edit" element={<CaseForm />} />
        <Route path="case-map" element={<CaseRelationships />} />
        <Route path="evidence" element={<Evidence />} />
        <Route path="evidence/upload" element={<EvidenceUpload />} />
        <Route path="evidence/:id" element={<EvidenceDetail />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="audit" element={<AuditLogs />} />
        <Route path="users" element={<Users />} />
        <Route path="backup" element={<Backup />} />
        <Route path="reports" element={<Reports />} />
        <Route path="profile" element={<Profile />} />
      </Route>
    </Routes>
  );
}
