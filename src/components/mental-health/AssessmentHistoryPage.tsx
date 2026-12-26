import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useArt } from '../field/art';
import Page from '../page/Page';
import ConfirmModal from '../ui/ConfirmModal';
import { NAMES } from './analyzer';
import { CATEGORIES } from './questionLogic';
import { loadCheckIns, removeCheckIn, type CheckIn } from './records';
import { Topics } from './Results';
import './assessment.css';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export default function AssessmentHistoryPage() {
  const { isAuthenticated, loading } = useAuth();
  const [all, setAll] = useState<CheckIn[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [doomed, setDoomed] = useState<CheckIn | null>(null);
  const [error, setError] = useState('');
  useArt({ figure: 'tree', x: 0.56, scale: 0.95 });

  useEffect(() => {
    if (loading) return;
    let live = true;
    loadCheckIns(isAuthenticated).then((list) => live && setAll(list));
    return () => {
      live = false;
    };
  }, [isAuthenticated, loading]);

  const remove = async () => {
    if (!doomed) return;
    if (await removeCheckIn(doomed)) setAll((list) => list?.filter((c) => c.id !== doomed.id) ?? null);
    else setError('That one could not be deleted. Try again in a moment.');
    setDoomed(null);
  };

  if (!all) return <Page name="Past check-ins">{null}</Page>;

  if (!all.length) {
    return (
      <Page name="Past check-ins">
        <h1 className="pg-title">Nothing here yet.</h1>
        <p className="hp-body">After your first check-in, this page keeps each one, so you can see what is changing.</p>
        <div className="pg-actions">
          <Link to="/assessment" className="hp-button">
            Take the first one
          </Link>
        </div>
      </Page>
    );
  }

  const lately = all.slice(0, 12).reverse();
  return (
    <Page name="Past check-ins">
      <h1 className="pg-title">
        {WORDS[all.length] ?? all.length} check-in{all.length > 1 && 's'}.
      </h1>
      <p className="hp-body">The last was on {day(all[0].date)}.</p>
      <div className="pg-actions">
        <Link to="/assessment" className="hp-button">
          Check in again
        </Link>
      </div>

      {lately.length > 1 && (
        <section className="pg-section">
          <h2 className="pg-h2">Bigger dots are heavier</h2>
          <div className="ah-map" tabIndex={0} role="group" aria-label="Each topic over time">
            {CATEGORIES.map((c) => (
              <p key={c} className="ah-line" style={{ '--n': lately.length } as React.CSSProperties}>
                <span>{NAMES[c]}</span>
                {lately.map((entry) => {
                  const score = Math.min(100, entry.result.categories[c]?.score ?? 0);
                  return (
                    <i
                      key={entry.id}
                      role="img"
                      aria-label={`${day(entry.date)}: ${Math.round(score)} out of 100`}
                      title={`${day(entry.date)}: ${Math.round(score)}`}
                      style={{ '--s': 0.14 + 0.86 * Math.sqrt(score / 100) } as React.CSSProperties}
                    />
                  );
                })}
              </p>
            ))}
          </div>
          <p className="pg-note">Oldest on the left, latest on the right.</p>
        </section>
      )}

      <section className="pg-section">
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <ul className="pg-rows">
          {all.map((entry, i) => (
            <li key={entry.id}>
              <button
                type="button"
                className="pg-row"
                aria-expanded={open === entry.id}
                onClick={() => setOpen(open === entry.id ? null : entry.id)}
              >
                <span className="pg-row-name">{day(entry.date)}</span>
                <span className="pg-row-side">{open === entry.id ? 'Close' : 'Open'}</span>
              </button>
              {open === entry.id && (
                <div className="ah-open">
                  <Topics entry={entry} previous={all[i + 1]} />
                  <button type="button" className="hp-link" onClick={() => setDoomed(entry)}>
                    Delete this check-in
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <ConfirmModal
        isOpen={!!doomed}
        onClose={() => setDoomed(null)}
        onConfirm={remove}
        title="Delete this check-in?"
        message={doomed ? `Your answers from ${day(doomed.date)} will be gone for good.` : ''}
        confirmText="Delete it"
        cancelText="Keep it"
      />
    </Page>
  );
}
