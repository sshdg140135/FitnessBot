import { useEffect, type ReactNode } from 'react';
export function Sheet({
  title,
  close,
  children,
  half = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  half?: boolean;
}) {
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label={title}
        className={'sheet ' + (half ? 'half' : '')}
      >
        <div className="bar">
          <strong>{title}</strong>
          <button onClick={close} aria-label="关闭">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
