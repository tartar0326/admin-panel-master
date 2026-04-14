interface ToastOptions {
  autoClose?: number;
}

function showToast(message: string, type: 'error' | 'success' | 'warning' | 'info'): void {
  if (typeof window === 'undefined') {
    console[type === 'error' ? 'error' : type === 'warning' ? 'warn' : 'log'](`[toast:${type}]`, message);
    return;
  }

  const existing = document.getElementById('__toast_container__');
  const container = existing ?? (() => {
    const el = document.createElement('div');
    el.id = '__toast_container__';
    el.style.cssText = 'position:fixed;top:1rem;right:1rem;z-index:9999;display:flex;flex-direction:column;gap:0.5rem;max-width:360px;';
    document.body.appendChild(el);
    return el;
  })();

  const colors: Record<string, string> = {
    error: '#ef4444',
    success: '#22c55e',
    warning: '#f59e0b',
    info: '#3b82f6',
  };

  const toast = document.createElement('div');
  toast.style.cssText = `background:${colors[type]};color:#fff;padding:0.75rem 1rem;border-radius:0.5rem;font-size:0.875rem;box-shadow:0 4px 6px rgba(0,0,0,0.1);opacity:1;transition:opacity 0.3s;`;
  toast.textContent = message;
  container.appendChild(toast);

  const remove = () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  };

  toast.addEventListener('click', remove);
  setTimeout(remove, 4000);
}

export const toast = {
  error: (message: string, _options?: ToastOptions): void => showToast(message, 'error'),
  success: (message: string, _options?: ToastOptions): void => showToast(message, 'success'),
  warning: (message: string, _options?: ToastOptions): void => showToast(message, 'warning'),
  info: (message: string, _options?: ToastOptions): void => showToast(message, 'info'),
};
