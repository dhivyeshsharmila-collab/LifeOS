export const AVATARS = [
  'linear-gradient(135deg,#A78BFA,#38BDF8)',
  'linear-gradient(135deg,#34D399,#0EA5E9)',
  'linear-gradient(135deg,#FBBF24,#F87171)',
  'linear-gradient(135deg,#F472B6,#8B5CF6)',
  'linear-gradient(135deg,#E2E8F0,#64748B)',
];

export function Avatar({ name, index, size = 48 }: { name: string; index: number; size?: number }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-bg shadow-lg ring-2 ring-white/20"
      style={{ width: size, height: size, background: AVATARS[index] ?? AVATARS[0], fontSize: size * 0.4 }}>
      {(Array.from(name.trim())[0] ?? 'L').toUpperCase()}
    </span>
  );
}
