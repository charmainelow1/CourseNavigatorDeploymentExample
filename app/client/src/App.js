import './css/App.css';

import { Routes, Route } from "react-router-dom";
import { Navigate } from 'react-router-dom';

import MainLayout from './layouts/MainLayout';

//import Entry from './pages/Entry';
import ChatInterface from './pages/ChatInterface';
import Profile from './pages/Profile';
import Explore from './pages/Explore';
import RoadMap from './pages/RoadMap';
import SignUp from './pages/SignUp';
import LogIn from './pages/LogIn';
import { LoadPage } from './pages/LoadPage';

import { useAuthContext } from './context/AuthContext';

function App() {

  return (
  
    <div>
      <Routes>
        {/*<Route path="/" element={<Entry />} />*/}
        <Route path="/" element={<LogIn />} />
        <Route path="/sign-up" element={<SignUp />} />

        <Route path="/profile" element={<ProtectedRoute><MainLayout children={<Profile />} /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><MainLayout children={<ChatInterface />} /></ProtectedRoute>} />
        <Route path="/explore" element={<ProtectedRoute><MainLayout children={<Explore />} /></ProtectedRoute>} />
        <Route path="/roadmap" element={<ProtectedRoute><MainLayout children={<RoadMap />} /></ProtectedRoute>} />
      </Routes>
    </div>
  );
}

function ProtectedRoute({ children }) {

  const { user, loading } = useAuthContext();

  if (loading) {
    return <LoadPage />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  } return children;
}

export default App;