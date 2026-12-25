import { useId, useRef, useState } from 'react';
import {
  COUNTRY_PRESETS, destinationNames, filterDestinations, getCities, matchDestination,
  type Destination, type DestinationOption,
} from '../data/destinations';
import { useT } from '../i18n';
import { cityLabel, countryLabel } from '../utils/destinationLabel';

function DestinationBox({ label, value, options, required, disabled, onChange, format }: {
  label: string;
  value: string;
  options: DestinationOption[];
  required?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  format: (value: string) => string;
}) {
  const { t } = useT();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string>();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const term = (query ?? '').trim().toLowerCase();
  const matchedByData = filterDestinations(options, query ?? '');
  const results = term
    ? options.filter(option => matchedByData.includes(option) || format(destinationNames(option)[0]).toLowerCase().includes(term))
    : matchedByData;

  function matchOption(list: DestinationOption[], text: string) {
    const lower = text.trim().toLowerCase();
    return matchDestination(list, text)
      ?? (lower ? list.find(option => format(destinationNames(option)[0]).toLowerCase() === lower) : undefined);
  }

  function close() {
    setOpen(false);
    setActive(-1);
    if (!required || value) setQuery(undefined);
  }

  function pick(option: DestinationOption) {
    input.current?.setCustomValidity('');
    onChange(destinationNames(option)[0]);
    setQuery(undefined);
    close();
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={id}>{label}</label>
      <input id={id} ref={input} role="combobox" autoComplete="off" aria-autocomplete="list"
        aria-expanded={open} aria-controls={open ? id + '-options' : undefined}
        aria-activedescendant={active >= 0 ? id + '-' + active : undefined}
        required={required} disabled={disabled} maxLength={12} value={query ?? format(value)}
        placeholder={t(required ? 'destination.searchCountry' : 'destination.enterCity')}
        className="block mt-1 w-full min-h-11 rounded-xl border border-[#D8C4A4] bg-[#FCF8EE] px-2.5 text-sm text-[#3E2F25] focus:border-[#B85E47] disabled:opacity-60"
        onFocus={e => { e.target.select(); setOpen(true); }}
        onClick={() => setOpen(true)}
        onBlur={close}
        onChange={e => {
          const text = e.target.value;
          setQuery(text);
          setOpen(true);
          setActive(-1);
          if (required) {
            const country = matchOption(options, text);
            e.target.setCustomValidity(text && !country ? t('destination.selectCountryFromList') : '');
            onChange(country ? destinationNames(country)[0] : '');
          } else {
            onChange(text);
          }
        }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            close();
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            if (!results.length) return;
            const next = e.key === 'ArrowDown' ? (active + 1) % results.length
              : active <= 0 ? results.length - 1 : active - 1;
            setActive(next);
            document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            const option = results[active] ?? matchOption(results, query ?? value)
              ?? (required && query ? results[0] : undefined);
            if (option) pick(option);
            else close();
          }
        }}
      />
      {open && (
        <div id={id + '-options'} role="listbox" aria-label={label}
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-[min(220px,35dvh)] overflow-y-auto overscroll-contain rounded-xl border border-[#D8C4A4] bg-[#fffaf0] shadow-lg"
          onMouseDown={e => e.preventDefault()}>
          {results.map((option, i) => {
            const [name, english] = destinationNames(option);
            return (
              <div key={name} id={id + '-' + i} role="option" aria-selected={name === value}
                className={`flex min-h-11 items-center justify-between gap-2 px-3 cursor-pointer hover:bg-[#F5E6D1] ${i === active ? 'bg-[#F5E6D1]' : ''}`}
                onClick={() => pick(option)}>
                <span className="text-sm">{format(name)}</span>
                <span className="text-right text-[#705C4E]">{english}</span>
              </div>
            );
          })}
          {!results.length && <div className="p-3">{t(required ? 'destination.countryNotFound' : 'destination.keepCustomPlace')}</div>}
        </div>
      )}
    </div>
  );
}

export function DestinationFields({ value, onChange, disabled }: {
  disabled?: boolean;
  value: Destination;
  onChange: (next: Destination) => void;
}) {
  const { t } = useT();
  const { country, city } = value;
  return (
    <>
      <DestinationBox label={t('destination.country')} disabled={disabled} required value={country} options={COUNTRY_PRESETS}
        format={countryLabel}
        onChange={next => onChange({ country: next, city: next === country ? city : '' })} />
      <DestinationBox label={t('destination.city')} disabled={disabled || !country} value={city} options={getCities(country)}
        format={cityLabel}
        onChange={next => onChange({ country, city: next })} />
    </>
  );
}
