import type { ReactNode } from 'react';

export function AppShell({
  children,
  page,
  onNavigate,
}: {
  children: ReactNode;
  page: 'analyze' | 'methodology';
  onNavigate: (page: 'analyze' | 'methodology') => void;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 md:px-6">
          <button
            type="button"
            onClick={() => onNavigate('analyze')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-sm font-bold text-primary shadow-[0_0_20px_rgba(59,130,246,0.25)]">
              A
            </span>
            <span className="font-semibold tracking-tight">
              AdoptProof <span className="text-primary">AI</span>
            </span>
          </button>
          <nav className="flex items-center gap-1 text-sm">
            <NavBtn active={page === 'analyze'} onClick={() => onNavigate('analyze')}>
              Analyze
            </NavBtn>
            <NavBtn
              active={page === 'methodology'}
              onClick={() => onNavigate('methodology')}
            >
              Methodology
            </NavBtn>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-10">{children}</main>
      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted">
        AdoptProof AI · Evidence-first adoption review · Not a security or legal certification
      </footer>
    </div>
  );
}

function NavBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 transition ${
        active
          ? 'bg-surface-bright text-on-surface'
          : 'text-muted hover:bg-surface-variant hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  );
}
