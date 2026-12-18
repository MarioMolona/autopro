import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import MentionsList from './MentionsList';

/** Campo de una línea con menciones: al escribir "@" aparece la lista de personas (se abre hacia arriba). */
export default function MentionInput({ value, onChange, onBlur, ...rest }) {
  const { activeUsers } = useAuth();
  const ref = useRef(null);
  const [filter, setFilter] = useState(null);

  const handleChange = (e) => {
    const v = e.target.value;
    onChange(v);
    const m = v.substring(0, e.target.selectionStart).match(/@([^@\s]*)$/);
    setFilter(m ? m[1] : null);
  };

  const pick = (user) => {
    const el = ref.current;
    const pos = el.selectionStart;
    const before = value.substring(0, pos).replace(/@[^@\s]*$/, '');
    onChange(`${before}@${user.fullName} ${value.substring(pos)}`);
    setFilter(null);
    setTimeout(() => { el.focus(); const p2 = before.length + user.fullName.length + 2; el.setSelectionRange(p2, p2); }, 0);
  };

  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <input ref={ref} value={value} onChange={handleChange} onBlur={(e) => { setFilter(null); onBlur?.(e); }} {...rest} style={{ width: '100%', ...(rest.style || {}) }} />
      {filter !== null && <MentionsList users={activeUsers} filter={filter} onSelect={pick} position={{ left: 0, top: 0, up: true }} />}
    </div>
  );
}
