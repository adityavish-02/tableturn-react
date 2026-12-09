import { useState } from 'react';
import BackendBanner from '../../components/BackendBanner.jsx';
import Icon from '../../components/Icon.jsx';
import Problem from '../../components/Problem.jsx';
import SectionTabs from '../../components/SectionTabs.jsx';
import { SkeletonLines } from '../../components/Skeleton.jsx';
import { fieldWords } from '../../data/messages.js';
import { BRANCH } from '../../data/restaurant.js';
import { useFloor, useSettings } from '../../hooks/useTableTurn.js';
import { useApp } from '../../state/AppContext.jsx';
import { useToast } from '../../components/Toast.jsx';

export default function Settings() {
  const { patch } = useApp();
  const { push } = useToast();
  const settingsQuery = useSettings();
  const floorQuery = useFloor();

  const [quoteDraft, setQuoteDraft] = useState(null);
  const [upgradeDraft, setUpgradeDraft] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [sent, setSent] = useState(null);
  const [saving, setSaving] = useState(false);

  const quote = quoteDraft ?? settingsQuery.data?.defaultQuoteMinutes ?? 40;
  const upgrade = upgradeDraft ?? settingsQuery.data?.smallPartyUpgrade ?? 'when_nobody_larger_waits';

  const fieldErrors = fieldWords(answer, sent);

  async function save(e) {
    e.preventDefault();
    const body = { defaultQuoteMinutes: Number(quote), smallPartyUpgrade: upgrade };
    setSaving(true);
    try {
      const res = await patch('/settings', body);
      setSent(body);
      setAnswer(res);
      if (res.ok) {
        setQuoteDraft(null);
        setUpgradeDraft(null);
        push('Settings saved.', 'ok');
      } else {
        push(res.body?.message ?? 'Could not save settings.', 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · runtime configuration</p>
          <h1 className="page-title">Settings</h1>
        </div>
        <SectionTabs personaId="manager" />
      </div>

      {settingsQuery.isError && settingsQuery.error?.networkError && (
        <BackendBanner error={settingsQuery.error} onRetry={() => settingsQuery.refetch()} />
      )}

      {settingsQuery.isLoading ? (
        <SkeletonLines rows={4} label="Loading settings" />
      ) : (
        <div className="split">
          <form className="card form" onSubmit={save} noValidate>
            <fieldset className="form-fields" disabled={saving}>
              <div className="field">
                <label className="field-label" htmlFor="cfg-quote">
                  Default quoted wait (minutes)
                </label>
                <div className={`input-wrap${fieldErrors.defaultQuoteMinutes ? ' has-error' : ''}`}>
                  <input
                    id="cfg-quote"
                    className="input mono"
                    type="number"
                    min={1}
                    max={240}
                    value={quote}
                    onChange={(e) => {
                      setQuoteDraft(e.target.value);
                      setAnswer(null);
                    }}
                  />
                </div>
                <p className={fieldErrors.defaultQuoteMinutes ? 'field-error' : 'field-help'}>
                  {fieldErrors.defaultQuoteMinutes ??
                    'Stamped onto newly joined parties without changing earlier quotes.'}
                </p>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="cfg-upgrade">
                  Small-party upgrade policy
                </label>
                <select
                  id="cfg-upgrade"
                  className="input"
                  value={upgrade}
                  onChange={(e) => {
                    setUpgradeDraft(e.target.value);
                    setAnswer(null);
                  }}
                >
                  <option value="when_nobody_larger_waits">When nobody larger waits (default)</option>
                  <option value="never">Never allow smaller parties on larger tables</option>
                  <option value="always">Always allow upgrades</option>
                </select>
                <p className="field-help">
                  Controls whether a smaller party may take a larger table when larger parties are waiting.
                </p>
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-block">
                {saving ? 'Saving…' : 'Save settings'} <Icon name="check" size={18} />
              </button>
            </fieldset>
          </form>

          <div className="card" style={{ padding: 24 }}>
            <h2 className="section-title">Floor configuration</h2>
            <dl className="facts">
              <div>
                <dt>Branch</dt>
                <dd>
                  {BRANCH.name} ({BRANCH.code})
                </dd>
              </div>
              <div>
                <dt>Largest table</dt>
                <dd className="mono">{settingsQuery.data?.maxCovers ?? 6} covers</dd>
              </div>
              <div>
                <dt>Total tables</dt>
                <dd className="mono">{floorQuery.data?.tables?.length ?? 22}</dd>
              </div>
            </dl>
            {answer?.ok && (
              <p className="drawer-result is-ok" style={{ marginTop: 16 }}>
                <Icon name="check" size={16} strokeWidth={2.4} /> Settings updated in database.
              </p>
            )}
            {answer && !answer.ok && (
              <div style={{ marginTop: 16 }}>
                <Problem answer={answer} facts={sent} compact />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
