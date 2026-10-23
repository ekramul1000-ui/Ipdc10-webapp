import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function PageHeader({ title, subtitle, backTo, showBack = true, actions }) {
  const navigate = useNavigate();
  return (
    <div className="mb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {(backTo || showBack) && (
            <button
              onClick={() => {
                if (backTo) { navigate(backTo); return; }
                const hasHistory = window.history.state && window.history.state.idx > 0;
                hasHistory ? navigate(-1) : navigate('/');
              }}
              aria-label="Go back"
              className="mt-0.5 rounded-lg border border-border bg-background p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              title="Go back"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}