import React, { useState } from 'react';
import type { User } from '../types.ts';
import { View } from '../types.ts';
import Logo from './Logo.tsx';

interface NavLinkProps {
  label: string;
  view: View;
  currentView: View;
  onClick: (view: View) => void;
}

const NavLink: React.FC<NavLinkProps> = ({ label, view, currentView, onClick }) => {
  const isActive = currentView === view;
  return (
    <button
      onClick={() => onClick(view)}
      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 w-full text-left ${
        isActive
          ? 'bg-blue-600 text-white shadow-sm'
          : 'text-slate-500 hover:bg-slate-200 hover:text-slate-700'
      }`}
    >
      {label}
    </button>
  );
};

interface HeaderProps {
  user: User;
  onLogout: () => void;
  navigateTo: (view: View) => void;
  currentView: View;
}

const Header: React.FC<HeaderProps> = ({ user, onLogout, navigateTo, currentView }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getNavLinks = (role: User['role']) => {
    const allLinks = [
      { label: "Dashboard", view: View.DASHBOARD, roles: ['admin', 'auditor', 'company', 'auditee', 'ship'] },
      { label: "Templates", view: View.TEMPLATES, roles: ['admin'] },
      { label: "Projects", view: View.PROJECTS, roles: ['admin', 'auditor', 'company', 'auditee', 'ship'] },
      { label: "Documents", view: View.DOCUMENTS, roles: ['admin', 'auditor', 'company', 'auditee', 'ship'] },
      { label: "Schedule", view: View.SCHEDULE, roles: ['admin', 'auditor'] },
      { label: "Ships", view: View.SHIPS, roles: ['admin', 'company'] },
      { label: "Companies", view: View.COMPANIES, roles: ['admin'] },
      { label: "Auditors", view: View.AUDITORS, roles: ['admin'] },
      { label: "Auditees", view: View.AUDITEES, roles: ['admin'] },
      { label: "Logs", view: View.LOGS, roles: ['admin', 'company'] },
      { label: "Rules", view: View.RULES, roles: ['admin'] },
    ];
    return allLinks.filter(link => link.roles.includes(role));
  }

  const navLinks = getNavLinks(user.role);

  const handleNavClick = (view: View) => {
    navigateTo(view);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-50">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <a className="flex items-center gap-2 flex-shrink-0" href="#/dashboard">
              <Logo className="h-8 w-8 text-blue-600" />
              <span className="text-xl font-bold text-slate-800 hidden sm:inline">Seawise AuditPro</span>
            </a>
          </div>

          <div className="flex items-center justify-end gap-4 flex-1">
             <nav className="hidden md:flex items-center gap-1">
               {navLinks.map(link => (
                 <NavLink key={link.view} {...link} currentView={currentView} onClick={handleNavClick} />
               ))}
            </nav>

            <div className="flex items-center gap-4">
              <div className="sm:flex sm:gap-4 items-center">
                 <div className="text-right hidden sm:block">
                    <p className="text-sm font-medium text-slate-700">{user.name}</p>
                    <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                 </div>
                 <button
                  onClick={onLogout}
                  title="Logout"
                  className="rounded-full bg-red-100 w-10 h-10 text-sm font-medium text-red-600 shadow-sm hover:bg-red-200 transition-colors flex items-center justify-center"
                >
                  <i className="fas fa-sign-out-alt"></i>
                </button>
              </div>

              <div className="block md:hidden">
                <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="rounded bg-slate-100 p-2 text-slate-600 transition hover:text-slate-600/75">
                  <i className="fas fa-bars"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
       {isMobileMenuOpen && (
        <div className="md:hidden absolute top-16 left-0 w-full bg-white shadow-lg border-t z-40">
            <nav className="flex flex-col p-4 gap-2">
                {navLinks.map(link => (
                    <NavLink key={link.view} {...link} currentView={currentView} onClick={handleNavClick} />
                ))}
            </nav>
        </div>
      )}
    </header>
  );
};

export default Header;