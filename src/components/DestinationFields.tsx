import { COUNTRY_PRESETS, type Destination } from '../data/destinations';

const field = 'block mt-1 w-full min-h-11 rounded-xl border border-[#D8C4A4] bg-[#FCF8EE] px-2.5 text-sm text-[#3E2F25] focus:border-[#B85E47]';

export function DestinationFields({ value, onChange }: {
  value: Destination;
  onChange: (next: Destination) => void;
}) {
  const { country, city } = value;
  return (
    <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-[#49382C]">
      <label>国家/地区 *
        <select required value={country} className={field}
          onChange={e => onChange({ country: e.target.value, city: country ? '' : city })}>
          <option value="" disabled>请选择</option>
          {country && !COUNTRY_PRESETS.some(p => p.country === country) && <option disabled>{country}</option>}
          {COUNTRY_PRESETS.map(p => <option key={p.countryCode}>{p.country}</option>)}
        </select>
      </label>
      <label>城市/地点（选填）
        <input type="text" maxLength={40} value={city} className={field} placeholder="输入城市或地点"
          onChange={e => onChange({ country, city: e.target.value })} />
      </label>
    </div>
  );
}
