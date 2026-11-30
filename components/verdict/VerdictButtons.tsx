'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { copy } from '@/lib/copy';
import { MAX_DISHES, addDish, onlyForLabel } from '@/lib/domain/review';
import { GoIcon, OnlyForIcon, SkipIcon } from '@/components/ui/icons';
import { burstFrom } from '@/components/interactive/burst';
import { cn } from '@/lib/cn';
import { ONLY_FOR_MAX, VERDICT_LABEL, type Verdict } from '@/lib/domain/verdict';

type Props = {
  /**
   * Called the moment the user commits: GO/SKIP on tap, ONLY FOR on save. ONLY FOR is a short
   * list of dishes: `onlyForText` is its label, `dishes` the full list.
   */
  onSelect: (verdict: Verdict, onlyForText?: string, dishes?: string[]) => void;
  value?: Verdict | null;
  disabled?: boolean;
  onlyForPlaceholder?: string;
  /** Dishes people name here, offered as one-tap chips for ONLY FOR. */
  dishSuggestions?: string[];
};

const tiles: Array<{ verdict: Verdict; Icon: typeof GoIcon; idle: string; picked: string }> = [
  {
    verdict: 'go',
    Icon: GoIcon,
    idle: 'bg-surface text-go border-go/60',
    picked: 'bg-go text-white border-go',
  },
  {
    verdict: 'skip',
    Icon: SkipIcon,
    idle: 'bg-surface text-skip border-skip/60',
    picked: 'bg-skip text-white border-skip',
  },
  {
    verdict: 'only_for',
    Icon: OnlyForIcon,
    idle: 'bg-surface text-onlyfor border-onlyfor/60',
    picked: 'bg-onlyfor text-white border-onlyfor',
  },
];

/**
 * The one required input in the log flow. Three big one-thumb targets.
 * GO and SKIP commit on tap; ONLY FOR reveals one short line (max 60 chars).
 */
export function VerdictButtons({
  onSelect,
  value = null,
  disabled = false,
  onlyForPlaceholder = 'e.g. Misal pav',
  dishSuggestions = [],
}: Props) {
  const [openOnlyFor, setOpenOnlyFor] = useState(value === 'only_for');
  const [text, setText] = useState('');
  const [dishes, setDishes] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const BURST: Record<Verdict, string> = { go: '#15803d', skip: '#c92a2a', only_for: '#a16207' };

  function tap(verdict: Verdict, el?: HTMLElement) {
    if (el) burstFrom(el, BURST[verdict]);
    if (verdict === 'only_for') {
      setOpenOnlyFor(true);
      // With dish chips to tap, don't pop the keyboard over them.
      if (!dishSuggestions.length) requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    setOpenOnlyFor(false);
    onSelect(verdict);
  }

  function addTyped() {
    if (!text.trim()) return;
    setDishes((d) => addDish(d, text));
    setText('');
    inputRef.current?.focus();
  }

  function submitOnlyFor(e: FormEvent) {
    e.preventDefault();
    // Whatever is still typed counts too, so "type one dish, tap Save" just works.
    const list = text.trim() ? addDish(dishes, text) : dishes;
    if (!list.length) return;
    onSelect('only_for', onlyForLabel(list, ONLY_FOR_MAX), list);
  }

  const offered = dishSuggestions
    .filter((s) => !dishes.some((d) => d.toLowerCase() === s.toLowerCase()))
    .slice(0, 6);
  const canSave = dishes.length > 0 || Boolean(text.trim());

  const shown = openOnlyFor ? 'only_for' : value;

  return (
    <div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Your verdict">
        {tiles.map(({ verdict, Icon, idle, picked }) => {
          const active = shown === verdict;
          return (
            <button
              key={verdict}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={(e) => tap(verdict, e.currentTarget)}
              className={cn(
                'flex min-h-22 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-card)] border-2',
                'text-base font-extrabold tracking-wide',
                'transition-[transform,background-color,color] duration-(--dur-tap) ease-(--ease-out) active:scale-[0.96]',
                'disabled:opacity-50',
                active ? picked : idle,
              )}
            >
              <Icon size={28} strokeWidth={2.25} />
              <span>{VERDICT_LABEL[verdict]}</span>
            </button>
          );
        })}
      </div>

      {openOnlyFor ? (
        <form
          onSubmit={submitOnlyFor}
          className="border-onlyfor/50 mt-3 rounded-[var(--radius-card)] border-2 p-3"
        >
          <p className="text-onlyfor text-sm font-bold">{copy.review.onlyForTitle}</p>
          <p className="text-muted text-xs">{copy.review.onlyForHint}</p>
          {dishes.length || offered.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {dishes.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed
                  onClick={() => setDishes(dishes.filter((x) => x !== d))}
                  className="border-onlyfor bg-onlyfor flex min-h-11 items-center gap-1 rounded-full border-2 px-3 text-sm font-semibold text-white"
                >
                  {d} <span aria-hidden>×</span>
                  <span className="sr-only">(remove)</span>
                </button>
              ))}
              {offered.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={false}
                  disabled={disabled || dishes.length >= MAX_DISHES}
                  onClick={() => setDishes(addDish(dishes, d))}
                  className="border-line flex min-h-11 items-center rounded-full border-2 px-3 text-sm font-medium"
                >
                  + {d}
                </button>
              ))}
            </div>
          ) : null}
          <div className="mt-2 flex gap-2">
            <label htmlFor={inputId} className="sr-only">
              {copy.review.dishPlaceholder}
            </label>
            <input
              ref={inputRef}
              id={inputId}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 60))}
              onKeyDown={(e) => {
                // Enter adds the dish to the list; Save (below) commits the verdict.
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTyped();
                }
              }}
              maxLength={60}
              placeholder={onlyForPlaceholder}
              autoComplete="off"
              enterKeyHint="enter"
              className="border-line bg-bg focus:border-onlyfor min-h-11 min-w-0 flex-1 rounded-[var(--radius-button)] border-2 px-3 text-sm outline-none"
              disabled={disabled || dishes.length >= MAX_DISHES}
            />
            <button
              type="button"
              onClick={addTyped}
              disabled={disabled || !text.trim()}
              className="border-onlyfor text-onlyfor min-h-11 rounded-[var(--radius-button)] border-2 px-3 text-sm font-bold disabled:opacity-50"
            >
              {copy.review.addDish}
            </button>
          </div>
          <button
            type="submit"
            disabled={disabled || !canSave}
            className="bg-onlyfor mt-3 min-h-12 w-full rounded-[var(--radius-button)] px-4 font-bold text-white transition-transform duration-(--dur-tap) active:scale-[0.97] disabled:opacity-50"
          >
            {canSave ? copy.review.onlyForSave : copy.review.onlyForPick}
          </button>
        </form>
      ) : null}
    </div>
  );
}
