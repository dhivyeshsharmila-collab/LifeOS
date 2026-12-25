import { useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Briefcase, Check, Clock, GraduationCap, Laptop, Mail, Rocket, User, Wallet } from 'lucide-react';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { parseMoney } from '../lib/money';
import { AuthShell } from '../components/AuthShell';
import { Avatar, AVATARS } from '../components/Avatar';
import type { Settings } from '../lib/types';

const OCCUPATIONS = [['Student', GraduationCap], ['Professional', Briefcase], ['Freelancer', Laptop], ['Entrepreneur', Rocket], ['Other', User]] as const;
const GOALS = [['Save money', 'Finance'], ['Get fitter', 'Health'], ['Grow my career', 'Career'], ['Learn a new skill', 'Learning'], ['Family time', 'Family']] as const;
const TITLES = ['Tell us about you', 'Shape your day', 'What matters to you?'];

function Field({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  const t = useT();
  return (
    <label className="block text-xs text-silver/80">
      <span className="mb-1.5 block">{t(label)}</span>
      <span className="relative block [&>.field]:pl-10"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute">{icon}</span>{children}</span>
    </label>
  );
}

/** First visit: three-step profile. Later visits: welcome back. */
export default function Onboarding({ onEnter }: { onEnter: () => void }) {
  const { settings, setSettings, add } = useStore();
  const t = useT();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [goal, setGoal] = useState('');
  const [budget, setBudget] = useState('');
  const [error, setError] = useState('');

  function finish(save: boolean) {
    if (save) {
      const amount = budget.trim() ? parseMoney(budget) : 0;
      if (amount === null) return setError('Enter a valid amount or leave it empty.');
      if (amount) add('budgets', { category: 'Other', limit: amount });
      for (const [title, area] of GOALS) if (picked.includes(title)) add('goals', { title: t(title), area, progress: 0 });
      if (goal.trim()) add('goals', { title: goal.trim(), area: 'Personal', progress: 0 });
    }
    setSettings({ onboarded: true });
    onEnter();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 0 && !settings.name.trim()) return setError('Please enter your name.');
    if (step === 0 && settings.email && !/^\S+@\S+\.\S+$/.test(settings.email)) return setError('Check the email address.');
    setError('');
    if (step < 2) setStep(step + 1);
    else finish(true);
  }

  if (settings.onboarded) {
    return (
      <AuthShell>
        <div className="space-y-5 text-center">
          <div className="pulse mx-auto w-fit rounded-full"><Avatar name={settings.name} index={settings.avatar} size={96} /></div>
          <div>
            <h2 className="text-2xl font-semibold">{t('Welcome back')}{settings.name ? `, ${settings.name}` : ''}</h2>
            <p className="mt-1 text-sm text-mute">{t('This profile is stored on this device and has no password.')}</p>
          </div>
          <button className="btn-primary shine w-full" onClick={onEnter}>{t('Enter LifeOS')} <ArrowRight size={16} /></button>
          <button className="btn-ghost w-full" onClick={() => { setSettings({ onboarded: false }); setStep(0); }}>{t('Edit my details')}</button>
        </div>
      </AuthShell>
    );
  }

  const set = (key: keyof Settings) => (e: { target: { value: string } }) => setSettings({ [key]: e.target.value });

  return (
    <AuthShell>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-accent">{step + 1} / 3</p>
          <h2 className="mt-1 text-2xl font-semibold">{t(TITLES[step])}</h2>
        </div>
        <div className="flex gap-1.5" aria-hidden>{TITLES.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${i <= step ? 'bg-gradient-to-r from-accent to-silver' : 'bg-white/10'}`} />)}</div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }} className="space-y-4">
            {step === 0 && (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={settings.name} index={settings.avatar} size={64} />
                  <div className="flex flex-wrap gap-1" role="group" aria-label={t('Choose an avatar colour')}>
                    {AVATARS.map((bg, i) => <button type="button" key={bg} aria-label={`${t('Avatar colour')} ${i + 1}`} aria-pressed={settings.avatar === i} onClick={() => setSettings({ avatar: i })}
                      className={`h-9 w-9 rounded-full border-2 transition hover:scale-110 ${settings.avatar === i ? 'border-white' : 'border-transparent'}`} style={{ background: bg }} />)}
                  </div>
                </div>
                <Field label="Your name" icon={<User size={16} />}><input className="field" autoComplete="name" maxLength={60} value={settings.name} onChange={set('name')} /></Field>
                <Field label="Email (optional)" icon={<Mail size={16} />}><input className="field" type="email" autoComplete="email" value={settings.email} onChange={set('email')} /></Field>
              </>
            )}
            {step === 1 && (
              <>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('Occupation')}>
                  {OCCUPATIONS.map(([name, Icon]) => (
                    <button type="button" key={name} aria-pressed={settings.occupation === name} onClick={() => setSettings({ occupation: name })}
                      className={`choice flex-col gap-1 py-3 ${settings.occupation === name ? 'choice-on' : ''}`}>
                      <Icon size={20} /><span className="max-w-full break-words text-[11px]">{t(name)}</span>
                    </button>
                  ))}
                </div>
                <Field label="Currency" icon={<Wallet size={16} />}><select className="field" value={settings.currency} onChange={set('currency')}>{['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'].map((c) => <option key={c}>{c}</option>)}</select></Field>
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  <Field label="Working day starts" icon={<Clock size={16} />}><input type="time" className="field" value={settings.workStart} onChange={set('workStart')} /></Field>
                  <Field label="Working day ends" icon={<Clock size={16} />}><input type="time" className="field" value={settings.workEnd} onChange={set('workEnd')} /></Field>
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <div className="flex flex-wrap gap-2">
                  {GOALS.map(([title]) => {
                    const on = picked.includes(title);
                    return <button type="button" key={title} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((p) => p !== title) : [...picked, title])} className={`choice gap-1.5 !rounded-full px-4 text-sm ${on ? 'choice-on' : ''}`}>{on && <Check size={14} />}{t(title)}</button>;
                  })}
                </div>
                <Field label="A personal goal (optional)" icon={<Rocket size={16} />}><input className="field" maxLength={120} value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>
                <Field label="Monthly budget (optional)" icon={<Wallet size={16} />}><input className="field" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {error && <p role="alert" className="text-sm text-bad">{t(error)}</p>}
        <div className="flex gap-2">
          {step > 0 && <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>{t('Back')}</button>}
          <button className="btn-primary shine flex-1">{t(step < 2 ? 'Continue' : 'Finish')} <ArrowRight size={16} /></button>
        </div>
        <button type="button" className="mx-auto block text-xs text-mute hover:text-ink" onClick={() => finish(false)}>{t('Skip')}</button>
      </form>
    </AuthShell>
  );
}
