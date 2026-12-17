import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useBoard } from '../../context/BoardContext';
import { mentionedUsers } from '../../utils/mentions';
import { loadQueue, removeFromQueue, MENTION_DELAY_MS } from '../../utils/mentionQueue';

/** Envía los avisos de mención 2 min después de cerrar la tarjeta, solo si la mención sigue ahí. */
export default function MentionDispatcher() {
  const { currentUser, allUsers, insertNotification } = useAuth();
  const { cards, comments, subtasks, selectedCard } = useBoard();
  const [version, setVersion] = useState(0);
  const timers = useRef(new Map());
  const latest = useRef({});
  latest.current = { currentUser, allUsers, insertNotification, cards, comments, subtasks };

  useEffect(() => {
    const on = () => setVersion((v) => v + 1);
    window.addEventListener('autopro:mention-queue', on);
    return () => window.removeEventListener('autopro:mention-queue', on);
  }, []);

  useEffect(() => {
    const queue = loadQueue();
    const openId = selectedCard?.id;
    // Quitar temporizadores de la tarjeta abierta (se cancelan) y de lo que ya no está en la cola
    for (const [key, t] of timers.current) {
      const item = queue.find((x) => x.key === key);
      if (!item || item.cardId === openId) { clearTimeout(t); timers.current.delete(key); }
    }
    // Programar los demás
    queue.filter((x) => x.cardId !== openId && !timers.current.has(x.key)).forEach((item) => {
      timers.current.set(item.key, setTimeout(() => {
        timers.current.delete(item.key);
        const { currentUser: me, allUsers: users, insertNotification: notify, cards: cs, comments: cm, subtasks: st } = latest.current;
        const card = cs.find((c) => String(c.id) === String(item.cardId));
        let text = '';
        if (card) {
          if (item.area === 'description') text = card.description;
          else if (item.area === 'comment') text = cm.find((c) => String(c.id) === String(item.refId))?.content;
          else if (item.area === 'subtask') text = st.find((t) => String(t.id) === String(item.refId))?.title;
        }
        const stillThere = mentionedUsers(text, users).some((u) => u.id === item.userId);
        if (stillThere && me) {
          notify(item.userId, 'mention', {
            cardTitle: card.title, mentionedBy: me.fullName, cardId: card.id, area: item.area, refId: item.refId,
            ...(item.area === 'comment' ? { commentId: item.refId } : {}),
          });
        }
        removeFromQueue(item.key);
      }, MENTION_DELAY_MS));
    });
  }, [selectedCard?.id, version]);

  useEffect(() => () => { for (const t of timers.current.values()) clearTimeout(t); }, []);
  return null;
}
