let activeLockCount = 0;

export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  activeLockCount += 1;
  if (activeLockCount === 1) {
    document.body.style.overflow = 'hidden';
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLockCount = Math.max(0, activeLockCount - 1);
    if (activeLockCount === 0) {
      document.body.style.overflow = '';
    }
  };
}
