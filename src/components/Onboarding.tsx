import { useState } from 'react';
import { PRIMARY_MODE_OPTIONS, isValidPrimaryMode } from '../lib/onboarding';
import type { UserProfile } from '../lib/types';

interface OnboardingProps {
  onComplete(profile: UserProfile): void;
  onShowPrivacy(): void;
}

export function Onboarding({ onComplete, onShowPrivacy }: OnboardingProps) {
  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');
  const [primaryMode, setPrimaryMode] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPrimaryMode(primaryMode)) return;
    onComplete({ primaryMode, onboardedAt: new Date().toISOString() });
  }

  return (
    <main className="onboarding">
      <section className="onboarding__panel" aria-labelledby="onboarding-title">
        {step === 'welcome' ? (
          <>
            <p className="eyebrow">Verdant Voyage</p>
            <h1 id="onboarding-title">Plan today's commute, cleaner.</h1>
            <p>
              See today's air quality and temperature, the best real route and fare, and your
              monthly CO₂ cut.
            </p>
            <p className="onboarding__privacy">
              No account. Your choices and trip log stay in this browser.
            </p>
            <div className="onboarding__actions">
              <button type="button" className="link-btn" onClick={onShowPrivacy}>
                Read privacy policy
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setStep('setup')}
              >
                Get started
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <button type="button" className="link-btn" onClick={() => setStep('welcome')}>
              Back
            </button>
            <h1 id="onboarding-title">Set up your commute</h1>
            <p>
              Pick the vehicle you prefer to travel with. This is only a preference: it breaks ties
              only when options have the same CO₂, fare, and time.
            </p>
            <label htmlFor="primary-mode">Preferred vehicle</label>
            <select
              id="primary-mode"
              value={primaryMode}
              onChange={(event) => setPrimaryMode(event.target.value)}
            >
              <option value="">Choose one</option>
              {PRIMARY_MODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="onboarding__actions">
              <button type="submit" className="btn btn--primary" disabled={!isValidPrimaryMode(primaryMode)}>
                Start using Verdant Voyage
              </button>
              <button type="button" className="link-btn" onClick={onShowPrivacy}>
                Read privacy policy
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
