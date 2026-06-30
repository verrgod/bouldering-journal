// frontend/src/App.tsx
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
    <div className="flex w-screen min-h-screen bg-brand-paper text-brand-dark">
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      <main className="flex-1 w-full min-w-0 overflow-y-auto">
        {renderPage()}
      </main>
    </div>
  );
}