import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  ScanLine,
  FileSpreadsheet,
  LogOut,
  User,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

interface SidebarProps {
  onCloseMobile?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
    if (onCloseMobile) onCloseMobile();
  };

  if (!user) return null;

  let menuItems: { name: string; path: string; icon: React.ComponentType<{ className?: string }> }[] = [];

  if (user.role === 'Admin') {
    menuItems = [
      { name: 'Admin Overview', path: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Student Directory', path: '/admin/students', icon: Users },
      { name: 'Teacher Directory', path: '/admin/teachers', icon: Briefcase },
      { name: 'Biometric Scanner', path: '/admin/scanner', icon: ScanLine },
      { name: 'Attendance Reports', path: '/admin/reports', icon: FileSpreadsheet },
    ];
  } else if (user.role === 'Teacher') {
    menuItems = [
      { name: 'Classroom Console', path: '/teacher/dashboard', icon: LayoutDashboard },
      { name: 'Biometric Scanner', path: '/teacher/scanner', icon: ScanLine },
      { name: 'Attendance Reports', path: '/teacher/reports', icon: FileSpreadsheet },
    ];
  } else {
    menuItems = [
      { name: 'Student Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
      { name: 'Live Check-in Scanner', path: '/student/live-attendance', icon: ScanLine },
    ];
  }

  return (
    <aside
      className={`h-full flex flex-col bg-[#0b142b] text-slate-100 border-r border-slate-800/80 transition-all duration-300 ease-out select-none ${
        collapsed ? 'w-[76px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-16 border-b border-white/10 flex items-center ${
          collapsed ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6e63eb] to-[#4338ca] flex items-center justify-center text-white shadow-lg shadow-indigo-950/60 ring-1 ring-white/15 shrink-0">
            <ScanLine className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base text-white tracking-tight leading-none truncate">
                SnapAttend
              </h1>
              <p className="text-[11px] text-[#bebbfa] mt-1 truncate">
                AI Attendance Platform
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand trigger when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="hidden lg:flex justify-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex items-center justify-center w-9 h-9 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {!collapsed && (
          <p className="px-3 text-[11px] font-medium text-slate-400 mb-2.5">
            {user.role} Workspace
          </p>
        )}

        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onCloseMobile}
            title={collapsed ? item.name : undefined}
            className={({ isActive }) =>
              `group relative flex items-center ${
                collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
              } py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#eaeafe]/12 text-white ring-1 ring-[#bebbfa]/25 shadow-sm'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? 'text-[#bebbfa]' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.name}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer / User Profile Details */}
      <div className="p-3 border-t border-white/10 bg-white/[0.02]">
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center mb-2' : 'gap-3 px-2 py-2 mb-2.5'
          } rounded-xl bg-white/[0.04] border border-white/5`}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6e63eb]/30 to-[#1d2f5e] overflow-hidden flex items-center justify-center border border-[#bebbfa]/25 shrink-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.name}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <User className="w-4 h-4 text-[#bebbfa]" />
            )}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-semibold text-white truncate leading-tight">
                {user.name}
              </h4>
              <p className="text-[11px] font-mono text-[#bebbfa]/80 truncate mt-0.5 tabular-nums">
                {user.role === 'Admin'
                  ? 'Administrator'
                  : user.role === 'Teacher'
                  ? user.teacherId || 'Faculty'
                  : user.rollNo || 'Student'}
              </p>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          id="logout-btn"
          type="button"
          title={collapsed ? 'Sign Out' : undefined}
          className={`w-full flex items-center justify-center ${
            collapsed ? 'px-2' : 'gap-2 px-3'
          } py-2.5 rounded-xl text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-500/20 border border-rose-400/15 hover:border-rose-400/35 transition-all duration-200 cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
};
