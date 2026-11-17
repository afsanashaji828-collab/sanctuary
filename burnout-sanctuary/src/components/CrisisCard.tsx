'use client';
import { FIND_HELP_URL, HELPLINES } from '@/config/helplines';

export default function CrisisCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section role="region" aria-label="Talk to someone now" className="mx-4 mb-3 rounded-2xl border border-rosewater/40 bg-rosewater/10 p-4">
      <p className="font-display text-lg">If you're thinking about ending your life or hurting yourself, please talk to a person right now.</p>
      <ul className="mt-3 space-y-1 text-sm">
        {HELPLINES.map((h) => (
          <li key={h.name}>
            {h.region}, {h.name}:{' '}
            <a className="font-medium text-moon underline underline-offset-2" href={`tel:${h.tel}`}>{h.contact}</a>
          </li>
        ))}
        <li>
          Elsewhere:{' '}
          <a className="text-moon underline underline-offset-2" href={FIND_HELP_URL} target="_blank" rel="noopener noreferrer">
            find a helpline near you
          </a>
        </li>
      </ul>
      <p className="mt-3 text-sm text-haze">If you're in immediate danger, call your local emergency number or go to someone nearby. I'm still here with you.</p>
      <button className="btn btn-quiet mt-2 -ml-3" onClick={onDismiss}>Hide this</button>
    </section>
  );
}
