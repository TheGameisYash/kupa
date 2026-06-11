import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  LayoutDashboard, Users, ShoppingCart, CreditCard, BookOpen,
  Package, BarChart3, AlertCircle, LogOut, Sun, Moon, Menu,
  Globe, ChevronDown, Bell
} from 'lucide-react';
import { cn } from '../lib/utils';

const navItems = [
  { key: 'dashboard' as const, icon: LayoutDashboard, path: '/' },
  { key: 'customers' as const, icon: Users, path: '/customers' },
  { key: 'sales' as const, icon: ShoppingCart, path: '/sales' },
  { key: 'payments' as const, icon: CreditCard, path: '/payments' },
  { key: 'ledger' as const, icon: BookOpen, path: '/ledger' },
  { key: 'inventory' as const, icon: Package, path: '/inventory' },
  { key: 'outstanding' as const, icon: AlertCircle, path: '/outstanding' },
  { key: 'reports' as const, icon: BarChart3, path: '/reports' },
];

interface LayoutProps {
  children: ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
}

export default function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  const { signOut, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [langDropdown, setLangDropdown] = useState(false);

  const handleNav = (path: string) => {
    onNavigate(path);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={cn(
        'fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-300 ease-in-out flex flex-col',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}>
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-orange-500 rounded-xl flex items-center justify-center shadow-md">
              <span className="text-white font-bold text-lg">K</span>
            </div>
            <div>
              <h1 className="font-bold text-gray-900 dark:text-white text-sm">{t.app.name}</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t.app.tagline}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map(item => {
            const isActive = currentPage === item.path;
            return (
              <button
                key={item.key}
                onClick={() => handleNav(item.path)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50 hover:text-gray-900 dark:hover:text-white'
                )}
              >
                <item.icon size={18} />
                {t.nav[item.key]}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={toggleTheme}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50 w-full transition-colors mb-2"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {theme === 'dark' ? t.theme.light : t.theme.dark}
          </button>

          <div className="relative mb-2">
            <button
              onClick={() => setLangDropdown(!langDropdown)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50 w-full transition-colors"
            >
              <Globe size={16} />
              {language === 'en' ? t.language.english : t.language.hindi}
              <ChevronDown size={14} className="ml-auto" />
            </button>
            {langDropdown && (
              <div className="absolute bottom-full left-0 w-full mb-1 bg-white dark:bg-gray-700 rounded-lg shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden z-10">
                <button onClick={() => { setLanguage('en'); setLangDropdown(false); }} className="w-full px-3 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300">{t.language.english}</button>
                <button onClick={() => { setLanguage('hi'); setLangDropdown(false); }} className="w-full px-3 py-2 text-sm text-left hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300">{t.language.hindi}</button>
              </div>
            )}
          </div>

          <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 truncate mb-1">{user?.email}</div>
          <button onClick={signOut} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 w-full transition-colors">
            <LogOut size={16} /> {t.auth.logout}
          </button>
        </div>
      </aside>

      <main className="flex-1 min-h-screen">
        <header className="lg:hidden sticky top-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(true)} className="text-gray-600 dark:text-gray-400"><Menu size={24} /></button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-orange-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">K</span>
            </div>
            <span className="font-bold text-gray-900 dark:text-white text-sm">{t.app.name}</span>
          </div>
          <button onClick={() => onNavigate('/notifications')} className="text-gray-600 dark:text-gray-400"><Bell size={20} /></button>
        </header>

        <div className="p-4 lg:p-6 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
