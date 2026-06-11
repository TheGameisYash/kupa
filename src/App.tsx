import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Sales from './pages/Sales';
import Payments from './pages/Payments';
import Ledger from './pages/Ledger';
import Inventory from './pages/Inventory';
import Outstanding from './pages/Outstanding';
import Reports from './pages/Reports';
import Notifications from './pages/Notifications';

function AppContent() {
  const { user, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState('/');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white font-bold text-xl">K</span>
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Auth />;

  const renderPage = () => {
    switch (currentPage) {
      case '/': return <Dashboard onNavigate={setCurrentPage} />;
      case '/customers': return <Customers />;
      case '/sales': return <Sales />;
      case '/payments': return <Payments />;
      case '/ledger': return <Ledger />;
      case '/inventory': return <Inventory />;
      case '/outstanding': return <Outstanding />;
      case '/reports': return <Reports />;
      case '/notifications': return <Notifications />;
      default: return <Dashboard onNavigate={setCurrentPage} />;
    }
  };

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
      {renderPage()}
    </Layout>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
