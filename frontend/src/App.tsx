// frontend/src/App.tsx
import { useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Journal from './pages/Journal';
import Sends from './pages/Sends';

export default function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'journal':
        return <Journal />;
      case 'sends':
        return <Sends />;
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