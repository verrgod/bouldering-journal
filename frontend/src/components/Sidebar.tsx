// components/Sidebar.tsx
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTableCells,
  faBook,
  faListCheck,
  faMountain,
} from '@fortawesome/free-solid-svg-icons';

interface SidebarProps {
  currentPage: string;
  setCurrentPage: (page: string) => void;
  sends: number;
  sessionCount: number;
  email: string;
  onSignOut: () => Promise<void>;
  signingOut: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: typeof faTableCells;
}

export default function Sidebar({ currentPage, setCurrentPage, sends, sessionCount, email, onSignOut, signingOut }: SidebarProps) {
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'DASHBOARD', icon: faTableCells },
    { id: 'journal', label: 'JOURNAL', icon: faBook },
    { id: 'sends', label: 'SENDS LOG', icon: faListCheck },
  ];

    return (
    <aside className="w-52 bg-brand-dark text-brand-cream p-5 flex flex-col justify-between shrink-0">
      {/* Logo */}
      <div>
        <div className="flex items-center gap-3 mb-10 border-2 border-black p-3 bg-brand-orange shadow-[4px_4px_0px_0px_#000]">
          <FontAwesomeIcon icon={faMountain} className="text-xl" />
          <div>
            <h1 className="font-black text-lg leading-none tracking-wider uppercase">Boulder</h1>
            <p className="text-xs font-mono text-orange-200">Journal</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="space-y-2">
          {navItems.map((item) => {
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentPage(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 font-bold text-sm text-left border-2 transition-all ${
                  isActive
                    ? 'bg-brand-orange text-white border-brand-orange shadow-[-3px_3px_0px_0px_rgba(0,0,0,0.4)]'
                    : 'bg-transparent text-stone-400 border-transparent hover:text-white hover:border-stone-600'
                }`}
              >
                <FontAwesomeIcon icon={item.icon} className="w-4" />
                <span className="tracking-wider">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer */}
      <div className="space-y-3">
        <div className="font-mono text-xs text-stone-400">
          {sends} sends • {sessionCount} sessions
        </div>
        <p className="font-mono text-xs text-stone-400 break-all">{email}</p>
        <button type="button" disabled={signingOut}
          onClick={() => void onSignOut()}
          className="w-full border-2 border-stone-500 px-3 py-2 text-left text-sm font-bold uppercase hover:border-white disabled:opacity-50">
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </aside>
  );
}
