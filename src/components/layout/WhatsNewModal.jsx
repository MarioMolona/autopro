import { useState } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { APP_VERSION, CHANGELOG, isNewer } from '../../data/changelog';

const KEY = 'autopro_last_seen_version';

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, v); } catch { /* sin almacenamiento: se mostrará de nuevo */ } };

/** Novedades: se muestran una sola vez, en el primer acceso tras una actualización grande. */
export default function WhatsNewModal() {
  const [lastSeen] = useState(read);
  const [open, setOpen] = useState(true);

  const isMobile = useIsMobile();
  // Cada plataforma solo ve las novedades que le corresponden (celular o web)
  const major = CHANGELOG.filter((c) => c.major && (!c.platform || c.platform === (isMobile ? 'mobile' : 'web')));
  // Sin registro previo: se muestra la versión grande más reciente.
  const unseen = lastSeen ? major.filter((c) => isNewer(c.version, lastSeen)) : major.slice(0, 1);

  if (!open || unseen.length === 0) return null;

  const close = () => { write(APP_VERSION); setOpen(false); };

  return (
    <Modal isOpen onClose={close} title="¡AutoPro se actualizó!" size="md" className="modal--card">
      <div className="whats-new">
        {unseen.map((c) => (
          <section key={c.version} style={{ marginBottom: 16 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{c.title}</h3>
            <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--color-text-secondary)' }}>
              Versión {c.version} · {c.date}
            </p>
            <ul style={{ margin: 0, paddingLeft: 22, listStyle: 'disc', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
              {c.items.map((item) => <li key={item} style={{ display: 'list-item', listStyle: 'disc' }}>{item}</li>)}
            </ul>
          </section>
        ))}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="button" variant="primary" onClick={close}>Entendido</Button>
        </div>
      </div>
    </Modal>
  );
}
