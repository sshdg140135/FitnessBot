import { useEffect, type ReactNode } from 'react';
export function Sheet({
  title,
  close,
  children,
  half = false,
  footer,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  half?: boolean;
  footer?: ReactNode;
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
        className={`sheet${half ? ' half' : ''}${footer ? ' sheetWithFooter' : ''}`}
      >
        <div className="bar">
          <strong>{title}</strong>
          <button onClick={close} aria-label="关闭">
            ×
          </button>
        </div>
        {footer ? (
          <>
            <div className="sheetBody">{children}</div>
            <footer className="sheetFooter">{footer}</footer>
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
