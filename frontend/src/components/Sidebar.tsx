// components/Sidebar.tsx
import { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTableCells,
  faBook,
  faListCheck,
  faMountain,
  faBars,
  faXmark,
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

const navItems = [
  { id: 'dashboard', label: 'DASHBOARD', icon: faTableCells },
  { id: 'journal', label: 'JOURNAL', icon: faBook },
  { id: 'sends', label: 'SENDS LOG', icon: faListCheck },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center gap-3 border-2 border-black bg-brand-orange shadow-[4px_4px_0px_0px_#000] ${compact ? 'px-2 py-1.5' : 'mb-10 p-3'}`}>
      <FontAwesomeIcon icon={faMountain} className="text-xl shrink-0" />
      <div>
        <span className={`block font-black leading-none tracking-wider uppercase ${compact ? 'text-sm' : 'text-lg'}`}>Boulder</span>
        <p className="text-xs font-mono text-orange-200">Journal</p>
      </div>
    </div>
  );
}

export default function Sidebar({ currentPage, setCurrentPage, sends, sessionCount, email, onSignOut, signingOut }: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  function openMenu() {
    const dialog = drawer.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      setMenuOpen(true);
    }
  }

  function closeMenu() {
    drawer.current?.close();
  }

  // A modal blocks the page behind it; also prevent background scrolling on phones.
  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    closeOnDesktop();
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', closeOnDesktop);
    };
  }, [menuOpen]);

  function navigate(page: string, mobile: boolean) {
    if (mobile) closeMenu();
    if (page !== currentPage) {
      setCurrentPage(page);
      window.scrollTo(0, 0);
    }
  }

  function navigation(mobile: boolean) {
    return (
      <nav aria-label={mobile ? 'Mobile navigation' : 'Main navigation'} className="space-y-2">
        {navItems.map((item) => {
          const isActive = currentPage === item.id;
          return (
            <button
              type="button"
              key={item.id}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => navigate(item.id, mobile)}
              className={`w-full flex items-center gap-3 px-4 py-3 font-bold text-sm text-left border-2 transition-all ${
                isActive
                  ? 'bg-brand-orange text-white border-brand-orange shadow-[-3px_3px_0px_0px_rgba(0,0,0,0.4)]'
                  : 'bg-transparent text-stone-400 border-transparent hover:text-white hover:border-stone-600'
              }`}
            >
              <FontAwesomeIcon icon={item.icon} className="w-4 shrink-0" />
              <span className="tracking-wider">{item.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  const footer = (
    <div className="space-y-3">
      <div className="font-mono text-xs text-stone-400">
        {sends} sends • {sessionCount} sessions
      </div>
      <p className="font-mono text-xs text-stone-400 break-all">{email}</p>
      <button type="button" disabled={signingOut}
        onClick={() => void onSignOut()}
        className="w-full border-2 border-stone-500 px-3 py-2 text-left text-sm font-bold uppercase hover:border-white disabled:opacity-50">
        {signingOut ? 'Signing out...' : 'Sign out'}
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop navigation remains unchanged. */}
      <aside className="hidden lg:flex w-52 bg-brand-dark text-brand-cream p-5 flex-col justify-between shrink-0">
        <div>
          <Brand />
          {navigation(false)}
        </div>
        {footer}
      </aside>

      {/* A compact sticky header replaces the sidebar below 1024px. */}
      <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-3 bg-brand-dark text-brand-cream border-b-2 border-black px-3 py-2 shrink-0">
        <Brand compact />
        <span className="ml-auto truncate font-mono text-[10px] tracking-wide text-stone-300">
          {navItems.find(item => item.id === currentPage)?.label}
        </span>
        <button
          ref={trigger}
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={openMenu}
          className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-brand-cream text-xl hover:bg-brand-orange"
        >
          <FontAwesomeIcon icon={faBars} />
        </button>
      </header>

      <dialog
        id="mobile-navigation"
        aria-label="Navigation menu"
        ref={drawer}
        onClose={() => {
          setMenuOpen(false);
          if (!window.matchMedia('(min-width: 64rem)').matches) {
            trigger.current?.focus({ preventScroll: true });
          }
        }}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right ||
              event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
        }}
        className="lg:hidden fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(19rem,88vw)] max-w-none border-r-2 border-black bg-brand-dark text-brand-cream p-4 backdrop:bg-black/55 overflow-y-auto"
      >
        <div className="flex min-h-full flex-col justify-between gap-8">
          <div>
            <div className="flex items-start justify-between gap-2">
              <Brand compact />
              <button type="button" aria-label="Close navigation menu" onClick={closeMenu}
                className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-stone-500 text-xl hover:border-white">
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>
            <div className="mt-8">{navigation(true)}</div>
          </div>
          {footer}
        </div>
      </dialog>
    </>
  );
}
