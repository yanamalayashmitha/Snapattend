import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';
import { CameraSettingsButton } from './CameraSettingsButton';
import { Menu, X, User, Clock, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion } from 'motion/react';
import { SnapBotWidget } from './chatbot/SnapBotWidget';

const ROUTE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Admin Overview',
  '/admin/students': 'Student Directory',
  '/admin/teachers': 'Teacher & Class Directory',
  '/admin/scanner': 'Biometric Scanner',
  '/admin/reports': 'Attendance Reports',
  '/teacher/dashboard': 'Classroom Console',
  '/teacher/scanner': 'Biometric Scanner',
  '/teacher/reports': 'Attendance Reports',
  '/student/dashboard': 'Student Dashboard',
  '/student/live-attendance': 'Live Check-in Scanner',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sidebar_collapsed') === 'true';
  });
  const { user } = useAuth();
  const location = useLocation();
  const [systemTime, setSystemTime] = useState<string>('');

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  useEffect(() => {
    const updateClock = () => {
      try {
        const d = new Date();
        const timePart = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(d);
        setSystemTime(timePart);
      } catch {
        setSystemTime(new Date().toLocaleTimeString());
      }
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  const currentPageTitle = ROUTE_TITLES[location.pathname] || 'Workspace';

  return (
    <div className="min-h-screen bg-[#f6f7fb] dark:bg-[#070d1f] flex transition-colors duration-300">
      {/* Desktop Collapsible Sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen shrink-0">
        <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleCollapse} />
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#060b18]/65 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex flex-col w-64 max-w-[82vw] bg-[#0b142b] shadow-2xl h-full">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-3 z-10 p-1.5 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <Sidebar onCloseMobile={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Viewport Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-40 h-16 bg-white/85 dark:bg-[#0b142b]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Contextual Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden h-9 w-9 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-[#eaeafe] dark:bg-[#132042] dark:hover:bg-[#1d2f5e] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/70 transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                {user?.role}
              </span>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
              <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {currentPageTitle}
              </span>
            </div>
          </div>

          {/* Right: IST Clock, Camera Settings, Theme Toggle, Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f4f5ff] dark:bg-[#132042] border border-[#d9d8fd]/70 dark:border-slate-700/70">
              <Clock className="w-3.5 h-3.5 text-[#5548d9] dark:text-[#bebbfa] shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">IST</span>
              <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
                {systemTime || '--:--'}
              </span>
            </div>

            <CameraSettingsButton />
            <ThemeToggle />

            <div className="hidden sm:block h-6 w-px bg-slate-200 dark:bg-slate-800" />

            <div className="flex items-center gap-2.5">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-semibold text-slate-900 dark:text-white leading-none">
                  {user?.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-none">
                  {user?.role}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0b142b] to-[#4338ca] text-white flex items-center justify-center font-display font-bold text-xs shadow-sm ring-1 ring-indigo-500/20 overflow-hidden shrink-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : user?.name ? (
                  user.name[0].toUpperCase()
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Body */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {children}
          </motion.div>
        </main>
      </div>
      <SnapBotWidget />
    </div>
  );
};
