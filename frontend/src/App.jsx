import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Services from './pages/Services.jsx';
import Apply from './pages/Apply.jsx';
import Identity from './pages/Identity.jsx';
import Family from './pages/Family.jsx';
import Applications from './pages/Applications.jsx';
import ApplicationDetail from './pages/ApplicationDetail.jsx';
import Certificate from './pages/Certificate.jsx';
import NewComplaint from './pages/NewComplaint.jsx';
import MyComplaints from './pages/MyComplaints.jsx';
import ComplaintDetail from './pages/ComplaintDetail.jsx';
import Track from './pages/Track.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminComplaints from './pages/AdminComplaints.jsx';
import AdminApplications from './pages/AdminApplications.jsx';
import AdminIdentities from './pages/AdminIdentities.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import IdentityReview from './pages/IdentityReview.jsx';
import AdminUsers from './pages/AdminUsers.jsx';

// Anything that submits or manages citizen data sits behind this guard. Visitors are sent to sign in and
// returned to the page they asked for afterwards.
function Protected({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted center">Loading...</p>;
  if (!user && role === 'admin') {
    return <Navigate to="/admin/login" replace state={{ from: `${location.pathname}${location.search}`, notice: 'Please sign in with your administrator account.' }} />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}`, notice: 'Please sign in or create an account to continue.' }} />;
  }
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/services" element={<Services />} />
        <Route path="/track" element={<Track />} />
        <Route path="/track/:ref" element={<Track />} />

        <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="/services/:type" element={<Protected><Apply /></Protected>} />
        <Route path="/identity" element={<Protected><Identity /></Protected>} />
        <Route path="/family" element={<Protected><Family /></Protected>} />
        <Route path="/applications" element={<Protected><Applications /></Protected>} />
        <Route path="/applications/:id" element={<Protected><ApplicationDetail /></Protected>} />
        <Route path="/applications/:id/certificate" element={<Protected><Certificate /></Protected>} />
        <Route path="/complaints" element={<Protected><MyComplaints /></Protected>} />
        <Route path="/complaints/new" element={<Protected><NewComplaint /></Protected>} />
        <Route path="/complaints/:id" element={<Protected><ComplaintDetail /></Protected>} />
        <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />

        <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
        <Route path="/admin/applications" element={<Protected role="admin"><AdminApplications /></Protected>} />
        <Route path="/admin/identities" element={<Protected role="admin"><AdminIdentities /></Protected>} />
        <Route path="/admin/identities/:id" element={<Protected role="admin"><IdentityReview /></Protected>} />
        <Route path="/admin/complaints" element={<Protected role="admin"><AdminComplaints /></Protected>} />
        <Route path="/admin/users" element={<Protected role="admin"><AdminUsers /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
