import { DISTRICTS } from '../constants.js';

const todayStr = () => new Date().toISOString().slice(0, 10);

// Renders a form from the field definitions served by the backend (the same definitions that validate the submission).
export default function DynamicForm({ fields, values, onChange, idPrefix = 'f' }) {
  const set = (key) => (e) => onChange({ ...values, [key]: e.target.value });
  return (
    <>
      {fields.map((f) => {
        const id = `${idPrefix}-${f.key}`;
        const required = f.required !== false;
        const v = values[f.key] ?? '';
        let input;
        if (f.type === 'select') {
          input = (
            <select id={id} required={required} value={v} onChange={set(f.key)}>
              <option value="">Select...</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          );
        } else if (f.key === 'district') {
          input = (
            <select id={id} required={required} value={v} onChange={set(f.key)}>
              <option value="">Select district...</option>
              {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              {v && !DISTRICTS.includes(v) && <option>{v}</option>}
            </select>
          );
        } else if (f.type === 'textarea') {
          input = <textarea id={id} rows={3} required={required} maxLength={f.max || 1000} value={v} onChange={set(f.key)} />;
        } else if (f.type === 'date') {
          input = <input id={id} type="date" required={required} max={f.notFuture === false ? undefined : todayStr()} min="1900-01-01" value={v} onChange={set(f.key)} />;
        } else if (f.type === 'number') {
          input = <input id={id} type="number" inputMode="numeric" required={required} min={f.min ?? 0} max={f.max} step="1" value={v} onChange={set(f.key)} />;
        } else if (f.type === 'cnic') {
          input = <input id={id} required={required} inputMode="numeric" placeholder="12345-1234567-1" pattern="[0-9\-\s]{13,15}" title="13-digit CNIC number" value={v} onChange={set(f.key)} />;
        } else if (f.type === 'phone') {
          input = <input id={id} type="tel" required={required} value={v} onChange={set(f.key)} />;
        } else {
          input = <input id={id} required={required} minLength={f.min} maxLength={f.max || 120} value={v} onChange={set(f.key)} />;
        }
        return (
          <label key={f.key} htmlFor={id}>
            {f.label}{!required && <span className="muted"> (optional)</span>}
            {input}
            {f.help && <small className="muted">{f.help}</small>}
          </label>
        );
      })}
    </>
  );
}
