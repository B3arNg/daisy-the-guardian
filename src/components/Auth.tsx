"use client";

import { useSyncExternalStore } from 'react';
import AuthForm from './AuthForm';
import OutsideScene from './OutsideScene';

function readHourOverride() {
  const raw = new URLSearchParams(window.location.search).get('hour');
  const h = raw === null ? NaN : Number(raw);
  return Number.isInteger(h) && h >= 0 && h <= 23 ? h : null;
}

/** The full sign-in screen. Only shown when sign-in is required (NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN). */
export default function Auth() {
  const hourOverride = useSyncExternalStore(() => () => {}, readHourOverride, () => null);

  return (
    <div className="on-dark relative min-h-dvh lg:overflow-hidden">
      <div className="relative h-[38dvh] min-h-56 lg:fixed lg:inset-0 lg:h-auto">
        <OutsideScene hourOverride={hourOverride} />
      </div>

      <div className="relative z-10 -mt-10 flex justify-center px-3 pb-8 lg:mt-0 lg:min-h-dvh lg:items-center lg:justify-end lg:px-[6vw] lg:pb-0">
        <main className="px-frame pop-in w-full max-w-[420px]">
          <AuthForm />
        </main>
      </div>
    </div>
  );
}
