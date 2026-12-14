import { useState } from 'react';
import type { Preset } from '../../../lib/presets';
import { PlusIcon } from './icons';

/**
 * Ready-made changes, each saved for the site with one click. Unlike a default, which is a request
 * Claude works on, a preset applies at once, so each row says what it does and offers to add it.
 */
export function PresetList({ presets, onAdd }: { presets: Preset[]; onAdd: (preset: Preset) => Promise<void> }) {
  const [adding, setAdding] = useState<string | null>(null);
  const add = async (preset: Preset) => {
    if (adding) return;
    setAdding(preset.id);
    try {
      await onAdd(preset);
    } finally {
      setAdding(null);
    }
  };
  return (
    <ul className="preset-list">
      {presets.map((preset) => (
        <li key={preset.id}>
          <button
            className="preset"
            type="button"
            disabled={adding !== null}
            aria-busy={adding === preset.id}
            onClick={() => void add(preset)}
            aria-label={`Add “${preset.title}”`}
          >
            <span className="preset-text">
              <span className="preset-title">{preset.title}</span>
              <span className="preset-description">{preset.description}</span>
            </span>
            <span className="preset-add" aria-hidden="true">
              {adding === preset.id ? (
                'Adding…'
              ) : (
                <>
                  <PlusIcon size={12} />
                  Add
                </>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
