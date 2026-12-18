import { useState, type FormEvent } from 'react';
import { verifyApiKey } from '../../../agent/anthropic';
import { setApiKey } from '../../../lib/secrets';
import type { ModelId } from '../../../lib/settings';

export function ApiKeyForm({ model, onSaved, autoFocus }: { model: ModelId; onSaved: () => void; autoFocus?: boolean }) {
  const [consent, setConsent] = useState(false);
  const [value, setValue] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'checking' } | { kind: 'error'; message: string }>({ kind: 'idle' });

  const save = async (key: string) => {
    if (!consent || !key || state.kind === 'checking') return;
    setState({ kind: 'checking' });
    try {
      await verifyApiKey(key, model);
      await setApiKey(key);
      setValue('');
      setState({ kind: 'idle' });
      onSaved();
    } catch (error) {
      setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(value.trim());
  };

  return (
    <form className="key-form" onSubmit={submit}>
      <p className="muted">
        Alter stores your key in Chrome and checks it with Anthropic. To make changes, AI requests send your
        conversation, page address and content, relevant saved changes and attached images to Anthropic.
        This may reveal private details. Anthropic charges for usage.
      </p>
      <label className="ai-consent">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        I agree to share this data with Anthropic.
      </label>
      <div className="key-form-row">
        <input
          className="input"
          type="password"
          placeholder="sk-ant-…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
          aria-label="Anthropic API key"
        />
        <button className="button primary" type="submit" disabled={!consent || !value.trim() || state.kind === 'checking'}>
          {state.kind === 'checking' ? 'Checking…' : 'Save'}
        </button>
      </div>
      {state.kind === 'error' && <p className="form-error">{state.message}</p>}
    </form>
  );
}
