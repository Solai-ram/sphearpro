export function passwordScore(password: string): { score: 0 | 1 | 2 | 3 | 4; label: string; color: string } {
  if (!password) return { score: 0, label: '', color: 'var(--border)' };
  let s = 0;
  if (password.length >= 8) s += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) s += 1;
  if (/\d/.test(password)) s += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) s += 1;
  const score = Math.min(4, Math.max(1, s)) as 1 | 2 | 3 | 4;
  const map: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
    1: { label: 'Weak', color: 'var(--danger)' },
    2: { label: 'Fair', color: 'var(--warning)' },
    3: { label: 'Good', color: 'var(--info)' },
    4: { label: 'Strong', color: 'var(--success)' },
  };
  return { score, ...map[score] };
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { score, label, color } = passwordScore(password);

  return (
    <div className="mt-1.5 space-y-1">
      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-1 rounded-full transition-colors"
            style={{ background: idx <= score ? color : 'var(--border)' }}
          />
        ))}
      </div>
      <p className="text-[11px] font-medium" style={{ color }}>
        Strength: {label}
      </p>
    </div>
  );
}

