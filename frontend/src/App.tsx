// frontend/src/App.jsx
import { useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';

export default function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'journal':
        return <div className="p-8"><h1 className="font-heading text-4xl">Journal</h1><p className="mt-4">Journal form coming soon...</p></div>;
      case 'sends':
        return <div className="p-8"><h1 className="font-heading text-4xl">Sends Log</h1><p className="mt-4">Log table coming soon...</p></div>;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="flex min-h-screen bg-brand-cream text-brand-dark">
      {/* Sidebar Component */}
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      
      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto">
        {renderPage()}
      </main>
    </div>
  );
}