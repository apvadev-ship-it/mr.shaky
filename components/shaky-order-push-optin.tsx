'use client';

import { useState } from 'react';
import { Bell, Check, Smartphone } from 'lucide-react';
import { toast } from 'sonner';

function decodeVapidKey(key: string) {
  const padded = key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

export function OrderPushOptIn({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [iosInstallHint, setIosInstallHint] = useState(false);

  const enable = async () => {
    if (busy) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      toast.error('Este navegador no admite avisos push.');
      return;
    }
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    if (isIos && !isInstalled) {
      setIosInstallHint(true);
      return;
    }

    setBusy(true);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.info('Los avisos están desactivados', { description: 'Puedes activarlos en los ajustes de notificaciones del navegador.' });
        return;
      }
      const keyResponse = await fetch('/api/push/key');
      if (!keyResponse.ok) throw new Error('push_not_ready');
      const { publicKey } = await keyResponse.json() as { publicKey: string };
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(publicKey),
      });
      const response = await fetch('/api/push/subscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, subscription: subscription.toJSON() }),
      });
      if (!response.ok) throw new Error('subscription_failed');
      setEnabled(true);
      toast.success('Avisos activados', { description: 'Te avisaremos cuando cambie el estado de tu pedido.' });
    } catch {
      toast.error('No pudimos activar los avisos', { description: 'Inténtalo de nuevo desde tu pedido.' });
    } finally {
      setBusy(false);
    }
  };

  return <div className="mo-push-optin">
    {iosInstallHint ? <>
      <span className="mo-push-icon"><Smartphone size={18} aria-hidden="true" /></span>
      <span className="mo-push-copy"><b>Activa avisos en tu iPhone</b><small>En Safari, toca Compartir → Añadir a pantalla de inicio. Abre Mr. Shaky desde ese icono y vuelve aquí.</small></span>
    </> : <>
      <span className="mo-push-icon"><Bell size={18} aria-hidden="true" /></span>
      <span className="mo-push-copy"><b>{enabled ? 'Avisos activados para este pedido' : 'Entérate de cada cambio'}</b><small>Te avisamos al cambiar el estado. El sonido depende de los ajustes de notificaciones de tu teléfono.</small></span>
      <button type="button" className="mo-push-button" disabled={busy || enabled} onClick={enable}>
        {enabled ? <><Check size={16} />Activados</> : <><Bell size={16} />{busy ? 'Activando…' : 'Activar avisos'}</>}
      </button>
    </>}
  </div>;
}
