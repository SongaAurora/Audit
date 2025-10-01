import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Dashboard from './views/Dashboard.tsx';
import Login from './views/Login.tsx';
import Templates from './views/Templates.tsx';
import Projects from './views/Projects.tsx';
import AddProject from './views/AddProject.tsx';
import AuditView from './views/AuditView.tsx';
import Header from './components/Header.tsx';
import Ships from './views/Ships.tsx';
import Companies from './views/Companies.tsx';
import Auditors from './views/Auditors.tsx';
import Auditees from './views/Auditees.tsx';
import Schedule from './views/Schedule.tsx';
import Logs from './views/Logs.tsx';
import Rules from './views/Rules.tsx';
import ProjectDetail from './views/ProjectDetail.tsx';
import ShipDetail from './views/ShipDetail.tsx';
import CompanyDetail from './views/CompanyDetail.tsx';
import Notification from './components/Notification.tsx';
import Documents from './views/Documents.tsx';
import { View } from './types.ts';
import type { User } from './types.ts';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<View>(View.DASHBOARD);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notification, setNotification] = useState<string | null>(null);

  const appInit = useCallback(async () => {
    setLoading(true);
    try {
        const token = localStorage.getItem('seawise_token');
        const sessionUser = localStorage.getItem('seawise_user');
        if (token && sessionUser) {
          // In a real app, you might want to verify the token with the backend here
          // For now, we trust the locally stored user object if a token exists
          setUser(JSON.parse(sessionUser));
        }
    } catch (e) {
        console.error(e);
        // If there's an error, clear potentially corrupted session data
        localStorage.removeItem('seawise_token');
        localStorage.removeItem('seawise_user');
    } finally {
        setLoading(false);
    }
  }, []);

  const handleHashChange = useCallback(() => {
    const hash = window.location.hash.slice(2); // remove #/
    const [view, id] = hash.split('/');
    
    if (Object.values(View).includes(view as View)) {
      setCurrentView(view as View);
      setSelectedId(id ? parseInt(id, 10) : null);
    } else {
      setCurrentView(View.DASHBOARD);
      setSelectedId(null);
    }
  }, []);

  useEffect(() => {
    window.addEventListener('hashchange', handleHashChange);
    handleHashChange(); // Initial load
    appInit();
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [handleHashChange, appInit]);

  const handleLogin = (loginData: { user: User, token: string }) => {
    setUser(loginData.user);
    localStorage.setItem('seawise_user', JSON.stringify(loginData.user));
    localStorage.setItem('seawise_token', loginData.token);
    setNotification(`Welcome back, ${loginData.user.name}!`);
    window.location.hash = '#/dashboard';
  };

  const handleLogout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('seawise_user');
    localStorage.removeItem('seawise_token');
    window.location.hash = '';
  }, []);

  const navigateTo = useCallback((view: View, id?: number) => {
    const newHash = id ? `/${view}/${id}` : `/${view}`;
    window.location.hash = newHash;
  }, []);
  
  const showNotification = useCallback((message: string) => {
      setNotification(message);
  }, []);

  const renderContent = () => {
    if (!user) return null;

    const commonProps = { user, navigateTo, showNotification };

    switch (currentView) {
      case View.DASHBOARD:
        return <Dashboard {...commonProps} />;
      case View.TEMPLATES:
        return <Templates />;
      case View.PROJECTS:
        return <Projects {...commonProps} />;
      case View.ADD_PROJECT:
         if (user?.role !== 'admin') {
            return (
                <div className="text-center p-8 bg-red-50 border border-red-200 rounded-lg max-w-lg mx-auto">
                    <i className="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
                    <h2 className="text-2xl font-bold text-red-700">Access Denied</h2>
                    <p className="text-red-600 mt-2">You do not have permission to create new projects. This action is restricted to administrators.</p>
                </div>
            );
        }
        return <AddProject {...commonProps} />;
      case View.PROJECT_DETAIL:
        return selectedId ? <ProjectDetail {...commonProps} projectId={selectedId} /> : <div>Project not found</div>;
      case View.AUDIT_VIEW:
        return selectedId ? <AuditView {...commonProps} projectId={selectedId} /> : <div>Project not found</div>;
      case View.SHIPS:
        return <Ships {...commonProps} />;
      case View.SHIP_DETAIL:
        return selectedId ? <ShipDetail {...commonProps} shipId={selectedId} /> : <div>Ship not found</div>;
      case View.COMPANIES:
        return <Companies {...commonProps} />;
      case View.COMPANY_DETAIL:
        return selectedId ? <CompanyDetail {...commonProps} companyId={selectedId} /> : <div>Company not found</div>;
      case View.AUDITORS:
        return <Auditors {...commonProps} />;
      case View.AUDITEES:
        return <Auditees {...commonProps} />;
      case View.DOCUMENTS:
        return <Documents {...commonProps} />;
      case View.LOGS:
        return <Logs {...commonProps} />;
      case View.RULES:
        return <Rules />;
      case View.SCHEDULE:
        return <Schedule {...commonProps} />;
      default:
        return <Dashboard {...commonProps} />;
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-100">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-800">
      <Header user={user} onLogout={handleLogout} navigateTo={(view) => navigateTo(view)} currentView={currentView} />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        {renderContent()}
      </main>
      {notification && <Notification message={notification} onClose={() => setNotification(null)} />}
    </div>
  );
};

export default App;