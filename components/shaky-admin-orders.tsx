'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@insforge/sdk';
import { Bell, Check, ChevronLeft, Clock3, LoaderCircle, LogOut, Package, RefreshCw, Truck, Trash2 } from 'lucide-react';

const insforge = createClient({ baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL, anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY });
type AdminOrder = { id: string; branch: string; pickup_date: string; pickup_time: string; customer_name: string; customer_phone: string; items: { name: string; qty: number }[]; subtotal: number; discount: number; total: number; payment_method: string; status: string; created_at: string };
const statusNames: Record<string, string> = { pending_payment: 'Esperando pago', pending_pickup: 'Pedido confirmado', paid: 'Pago confirmado', preparing: 'En preparación', onway: 'En camino', completed: 'Entregado', cancelled: 'Cancelado', failed: 'Pago rechazado', refunded: 'Reembolsado' };
const statusTone: Record<string, string> = { pending_payment: 'waiting', pending_pickup: 'waiting', paid: 'waiting', preparing: 'preparing', onway: 'onway', completed: 'done', cancelled: 'cancelled' };
const nextStatus: Record<string, { value: string; label: string; icon: typeof Package }> = {
  pending_pickup: { value: 'preparing', label: 'Empezar preparación', icon: Package },
  paid: { value: 'preparing', label: 'Empezar preparación', icon: Package },
  preparing: { value: 'onway', label: 'Marcar en camino', icon: Truck },
  onway: { value: 'completed', label: 'Marcar entregado', icon: Check },
};
const money = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
const dateText = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

export function ShakyAdminOrders() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = async (token: string) => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/orders', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await response.json() as { orders?: AdminOrder[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudieron consultar los pedidos.');
      setOrders(data.orders ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Error al cargar pedidos.'); }
    finally { setBusy(false); }
  };

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      let token: string | undefined;
      if (otpSent) {
        const result = await insforge.auth.verifyOtp({ email: email.trim(), otp: otp.trim() });
        if (result.error) throw new Error(result.error.message || 'No se pudo validar el correo.');
        token = result.data?.accessToken;
      } else {
        const result = await insforge.auth.signInWithOtp({ email: email.trim() });
        if (result.error) throw new Error(result.error.message || 'No pudimos enviar el código.');
        setOtpSent(true); setNotice('Te enviamos un código de acceso de un solo uso.'); return;
      }
      if (!token) throw new Error('No recibimos una sesión válida.');
      const response = await fetch('/api/admin/orders', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await response.json() as { orders?: AdminOrder[]; error?: string };
      if (!response.ok) throw new Error(response.status === 401 ? 'Este correo no tiene acceso al panel.' : data.error || 'No se pudieron consultar los pedidos.');
      setAccessToken(token); setOrders(data.orders ?? []); setNotice('Sesión segura iniciada.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo iniciar sesión.'); }
    finally { setBusy(false); }
  };

  const updateStatus = async (order: AdminOrder, status: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ orderId: order.id, status }) });
      const data = await response.json() as { error?: string; notification?: { sent: number; attempted: number; failed: number; configured: boolean; subscribed: number; lookupFailed?: boolean } };
      if (!response.ok) throw new Error(data.error || 'No se pudo cambiar el estado.');
      setOrders((list) => list.map((item) => item.id === order.id ? { ...item, status } : item));
      const push = data.notification;
      const delivery = !push ? 'No se pudo comprobar el envío.'
        : !push.configured ? 'Aviso push sin configurar en el servidor.'
        : push.lookupFailed ? 'No se pudieron leer las suscripciones; revisa los registros del servidor.'
        : push.subscribed === 0 ? 'Este cliente no activó avisos para este pedido; el cambio queda visible en Mis pedidos.'
        : push.sent > 0 ? `El proveedor aceptó el aviso para ${push.sent} dispositivo(s).`
        : `El proveedor rechazó ${push.failed} aviso(s); el cambio queda visible en Mis pedidos.`;
      setNotice(`Estado actualizado: ${statusNames[status]}. ${delivery}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cambiar el estado.'); }
    finally { setBusy(false); }
  };

  const deleteOrder = async (order: AdminOrder) => {
    if (!window.confirm(`¿Borrar definitivamente el pedido #${order.id.slice(0,8).toUpperCase()} de ${order.customer_name}? Esta acción no se puede deshacer.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/orders', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ orderId: order.id }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudo borrar el pedido.');
      setOrders(list => list.filter(item => item.id !== order.id));
      setNotice(`Pedido #${order.id.slice(0,8).toUpperCase()} eliminado.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo borrar el pedido.'); }
    finally { setBusy(false); }
  };

  return <main className="admin-page">
    <header className="admin-top"><Link href="/" aria-label="Volver al sitio"><ChevronLeft size={18} />Sitio Mr. Shaky</Link><span>MR. SHAKY <b>ADMIN</b></span><span className="admin-live"><i />Pedidos en vivo</span></header>
    <div className="admin-content">
      <div className="admin-heading"><div><span className="admin-eyebrow">Panel de control</span><h1>Pedidos <em>recientes</em></h1><p>Actualiza el estado y avisaremos al cliente en su celular.</p></div>{accessToken&&<button className="admin-refresh" disabled={busy} onClick={()=>loadOrders(accessToken)}><RefreshCw size={17}/>Actualizar</button>}</div>
      {!accessToken ? <form className="admin-login" onSubmit={signIn}>
        <div className="admin-login-mark"><Package size={23}/></div><h2>Acceso del equipo</h2><p>Inicia con el correo autorizado del negocio. Te enviaremos un código de un solo uso.</p>
        {!otpSent ? <label>Correo del negocio<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="equipo@negocio.com" /></label> : <label>Código de acceso<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))} placeholder="000000" /></label>}
        <button className="admin-primary" type="submit" disabled={busy}>{busy?<LoaderCircle className="admin-spin" size={17}/>:<Bell size={17}/>} {busy?'Procesando…':otpSent?'Entrar al panel':'Enviar código'}</button>
        {otpSent&&<button className="admin-text-button" type="button" onClick={()=>{setOtpSent(false);setOtp('');setNotice('')}}>Usar otro correo</button>}
        {notice&&<p className="admin-notice">{notice}</p>}{error&&<p className="admin-error">{error}</p>}
      </form> : <>
        <div className="admin-summary"><span><Package size={18}/><b>{orders.filter(o=>!['completed','cancelled','failed','refunded'].includes(o.status)).length}</b> activos</span><span><Clock3 size={18}/><b>{orders.filter(o=>o.status==='preparing'||o.status==='onway').length}</b> en proceso</span><button onClick={()=>{setAccessToken('');setOrders([]);void insforge.auth.signOut()}}><LogOut size={16}/>Cerrar sesión</button></div>
        {notice&&<p className="admin-notice admin-wide-notice">{notice}</p>}{error&&<p className="admin-error admin-wide-notice">{error}</p>}
        {busy&&orders.length===0?<div className="admin-loading"><LoaderCircle className="admin-spin"/>Cargando pedidos…</div>:orders.length===0?<div className="admin-empty"><Package size={30}/><h2>Aún no hay pedidos</h2><p>Los pedidos nuevos aparecerán aquí.</p></div>:<div className="admin-order-list">{orders.map(order=>{
          const next=nextStatus[order.status]; const Icon=next?.icon;
          return <article className="admin-order" key={order.id}><header><span className="admin-order-id">#{order.id.slice(0,8).toUpperCase()}</span><span className={`admin-status ${statusTone[order.status]||''}`}>{statusNames[order.status]||order.status}</span><time>{dateText(order.pickup_date)} · {order.pickup_time}</time></header>
            <div className="admin-customer"><strong>{order.customer_name}</strong><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a><span>{order.branch}</span></div>
            <ul>{order.items.map((item,index)=><li key={`${item.name}-${index}`}><span><b>{item.qty}×</b> {item.name}</span><span></span></li>)}</ul>
            <footer><strong>{money(order.total)}</strong><div className="admin-order-actions">{order.status==='pending_payment'?<small>Esperando confirmación de Wompi</small>:next&&Icon?<button disabled={busy} onClick={()=>updateStatus(order,next.value)}><Icon size={16}/>{next.label}</button>:order.status==='completed'?<small>Pedido finalizado</small>:order.status==='cancelled'?<small>Pedido cancelado</small>:null}<button className="admin-delete" disabled={busy} onClick={()=>deleteOrder(order)} aria-label={`Borrar pedido ${order.id.slice(0,8)}`}><Trash2 size={15}/>Borrar</button></div></footer>
          </article>;
        })}</div>}
      </>}
      <p className="admin-footnote"><Bell size={15}/>Los avisos al celular se envían si el cliente los activó desde Mis pedidos. Si no, el estado queda actualizado en su seguimiento.</p>
    </div>
  </main>;
}
