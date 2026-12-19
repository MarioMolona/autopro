import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getCaretCoordinates } from '../../utils/caret';
import MentionsList from './MentionsList';

/** Cuadro de texto con menciones: al escribir "@" aparece la lista de personas. */
export default function MentionTextarea({ value, onChange, onBlur, ...rest }) {
  const { activeUsers } = useAuth();
  const ref = useRef(null);
  const [mention, setMention] = useState(null);

  const handleChange = (e) => {
    const v = e.target.value;
    onChange(v);
    const pos = e.target.selectionStart;
    const m = v.substring(0, pos).match(/@([^@\s]*)$/);
    if (m) {
      const c = getCaretCoordinates(e.target, pos);
      setMention({ filter: m[1], position: { top: c.top + 20, left: Math.min(c.left, 120), up: window.innerWidth <= 768 } });
    } else {
      setMention(null);
    }
  };

  const pick = (user) => {
    const el = ref.current;
    const pos = el.selectionStart;
    const before = value.substring(0, pos).replace(/@[^@\s]*$/, '');
    const after = value.substring(pos);
    onChange(`${before}@${user.fullName} ${after}`);
    setMention(null);
    setTimeout(() => { el.focus(); const p2 = before.length + user.fullName.length + 2; el.setSelectionRange(p2, p2); }, 0);
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <textarea ref={ref} value={value} onChange={handleChange} onBlur={(e) => { setTimeout(() => setMention(null), 150); onBlur?.(e); }} {...rest} style={{ width: '100%', boxSizing: 'border-box', ...(rest.style || {}) }} />
      {mention && <MentionsList users={activeUsers} filter={mention.filter} onSelect={pick} position={mention.position} />}
    </div>
  );
}
