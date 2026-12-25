import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { LifeOrbit } from './LifeOrbit';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
      <span className="logo-ring" aria-hidden /> Life<span className="-ml-2 text-silver/60">OS</span>
    </span>
  );
}

/** Split layout: animated product story on the left, glass form on the right. Stacks on phones. */
export function AuthShell({ children }: { children: ReactNode }) {
  const t = useT();
  const { language } = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  return (
    <>
      <div className="login-bg" aria-hidden />
      <main className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-8 p-4 py-6 sm:p-8 lg:grid-cols-2 lg:gap-14">
        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <Logo />
            <button className="btn-ghost !min-h-9 backdrop-blur-md" onClick={() => setSettings({ language: language === 'ta' ? 'en' : 'ta' })}>{language === 'ta' ? 'English' : 'தமிழ்'}</button>
          </div>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}
            className="headline mt-6 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {t('One Life. One System. Infinite Possibilities.')}
          </motion.h1>
          <p className="mt-4 max-w-md text-sm text-silver/80 sm:text-base">{t('Tasks, money, habits and goals in one calm, private place.')}</p>
          <div className="mt-4 lg:mt-6"><LifeOrbit /></div>
        </section>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }} className="mx-auto w-full min-w-0 max-w-md">
          <div className="glass glass-strong p-5 sm:p-8">{children}</div>
        </motion.div>
      </main>
    </>
  );
}
