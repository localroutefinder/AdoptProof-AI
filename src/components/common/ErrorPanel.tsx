import { AlertTriangle } from 'lucide-react';

export function ErrorPanel({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex gap-3 rounded-md border border-danger/40 bg-danger/10 p-4">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
      <div>
        <p className="font-semibold text-danger">{title}</p>
        <p className="mt-1 text-sm text-on-surface/80">{message}</p>
      </div>
    </div>
  );
}
