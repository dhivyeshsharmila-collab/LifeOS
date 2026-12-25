import { useEffect, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CheckSquare, FileText, Flame, HeartPulse, PiggyBank, Target, Wallet } from 'lucide-react';
import { useT } from '../lib/i18n';

const MODULES = [
  { icon: CheckSquare, name: 'Tasks', text: 'Plan it, then tick it off', ring: 0, angle: 0, colour: '#A78BFA' },
  { icon: CalendarDays, name: 'Calendar', text: 'Plans around your meetings', ring: 1, angle: 36, colour: '#38BDF8' },
  { icon: Wallet, name: 'Expenses', text: 'Budgets to the last paisa', ring: 0, angle: 120, colour: '#34D399' },
  { icon: Flame, name: 'Habits', text: 'Streaks that keep you going', ring: 1, angle: 108, colour: '#FBBF24' },
  { icon: Target, name: 'Goals', text: 'See progress and conflicts', ring: 0, angle: 240, colour: '#F472B6' },
  { icon: PiggyBank, name: 'Savings', text: 'Watch your targets grow', ring: 1, angle: 180, colour: '#5EEAD4' },
  { icon: HeartPulse, name: 'Wellness', text: 'Energy, sleep and mood', ring: 1, angle: 252, colour: '#F87171' },
  { icon: FileText, name: 'Documents', text: 'Receipts read for you', ring: 1, angle: 324, colour: '#CBD5E1' },
];

/** Login-screen animation: every part of life orbiting, and feeding into, one system. */
export function LifeOrbit() {
  const t = useT();
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setActive((i) => (i + 1) % MODULES.length), 2600);
    return () => clearInterval(timer);
  }, []);
  const current = MODULES[active];

  return (
    <div className="w-full">
      <div className="orbit-stage" aria-hidden>
        <div className="orbit-path orbit-path-0" />
        <div className="orbit-path orbit-path-1" />
        {[0, 1].map((ring) => (
          <div key={ring} className={`orbit-ring orbit-ring-${ring}`}>
            {MODULES.map((m, i) => m.ring === ring && (
              <div key={m.name} className="orbit-arm" style={{ '--angle': `${m.angle}deg`, '--colour': m.colour } as CSSProperties}>
                <span className={`orbit-beam ${i === active ? 'orbit-beam-on' : ''}`} />
                <span className="orbit-slot">
                  <span className="orbit-upright">
                    <span className={`orbit-node ${i === active ? 'orbit-node-on' : ''}`}><m.icon size={18} /></span>
                  </span>
                </span>
              </div>
            ))}
          </div>
        ))}
        <div className="orbit-core">
          <span className="logo-ring !h-10 !w-10" />
        </div>
      </div>
      <div className="mt-3 h-12 text-center" aria-live="off">
        <AnimatePresence mode="wait">
          <motion.p key={current.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="text-sm">
            <span className="font-semibold" style={{ color: current.colour }}>{t(current.name)}</span>
            <span className="block text-xs text-mute">{t(current.text)}</span>
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
