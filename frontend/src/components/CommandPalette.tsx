import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store';
import { navTree } from '../navigation';
import { can } from '../utils';
import type { Me } from '../api';
import { Icon } from './ui';

type Entry = { id: string; label: string; hint?: string; icon: string; run: () => void };

/** Keyboard-first jump list over every page plus the few actions people repeat all day. */
export default function CommandPalette({ open, onClose, me }: {
  open: boolean; onClose: () => void; me?: Me | null;
}) {
  const { tr } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const entries = useMemo<Entry[]>(() => {
    const actions: Entry[] = [
      { id: 'act:new', label: tr('item.new'), hint: tr('nav.itemGroup'), icon: 'plus', run: () => navigate('/items/new') },
      { id: 'act:notifications', label: tr('nav.notifications'), hint: tr('nav.reminderGroup'), icon: 'bell', run: () => navigate('/notifications') },
      { id: 'act:export', label: tr('nav.export'), hint: tr('nav.data'), icon: 'export', run: () => navigate('/export') }
    ];
    const pages: Entry[] = navTree.flatMap((group) => group.children
      .filter((leaf) => !leaf.perm || can(me ?? null, leaf.perm))
      .map((leaf) => ({
        id: `go:${leaf.to}`,
        label: tr(leaf.key),
        hint: tr(group.key),
        icon: leaf.icon,
        run: () => navigate(leaf.to)
      })));
    return [...actions, ...pages];
  }, [tr, navigate, me]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries.slice(0, 10);
    const matched = entries
      .filter((entry) => `${entry.label} ${entry.hint ?? ''}`.toLowerCase().includes(needle));
    // Typing a word also searches the item list, not just the menu.
    const items: Entry[] = needle.length >= 2 && can(me ?? null, 'item:read')
      ? [{
        id: 'q:items',
        label: `${tr('nav.items')}: ${query.trim()}`,
        hint: tr('common.search'),
        icon: 'search',
        run: () => navigate(`/items?query=${encodeURIComponent(query.trim())}`)
      }]
      : [];
    return [...items, ...matched].slice(0, 10);
  }, [entries, query, tr, navigate, me]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => { setCursor(0); }, [query]);

  useEffect(() => {
    listRef.current?.querySelector('.cmdk-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  if (!open) return null;

  function move(delta: number) {
    setCursor((current) => {
      if (!filtered.length) return 0;
      return (current + delta + filtered.length) % filtered.length;
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
    else if (event.key === 'Enter') {
      event.preventDefault();
      filtered[cursor]?.run();
      onClose();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div className="cmdk-backdrop" onMouseDown={onClose}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label={tr('common.search')}
           onMouseDown={(event) => event.stopPropagation()}>
        <div className="cmdk-field">
          <Icon name="search" size={16} />
          <input ref={inputRef} className="cmdk-input" value={query}
                 placeholder={tr('cmdk.placeholder')}
                 onChange={(event) => setQuery(event.target.value)}
                 onKeyDown={onKeyDown} />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" ref={listRef}>
          {!filtered.length && <div className="cmdk-empty">{tr('cmdk.empty')}</div>}
          {filtered.map((entry, index) => (
            <button key={entry.id} className={`cmdk-item ${index === cursor ? 'active' : ''}`}
                    onMouseEnter={() => setCursor(index)}
                    onClick={() => { entry.run(); onClose(); }}>
              <Icon name={entry.icon} size={15} />
              <span className="cmdk-label">{entry.label}</span>
              {entry.hint && <span className="cmdk-hint">{entry.hint}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
