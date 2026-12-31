'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@insforge/sdk';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import {
  Activity, ArrowRight, ArrowUpRight, Bell, Boxes, Ellipsis, Menu as MenuIcon,
  CalendarDays, Check, CircleDollarSign, Users, Phone, Mail,
  LayoutDashboard, LoaderCircle, LogOut, Package, RefreshCw, Search,
  ShoppingBag, Sparkles, Trash2, Truck, Utensils, X, Megaphone, Send,
} from 'lucide-react';
import { money } from '@/lib/demo-data';
import { useProductAvailability } from '@/components/product-availability';

const insforge = createClient({ baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL, anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY });
type Item = { id?: string; name: string; qty: number };
type AdminOrder = { id: string; branch: string; pickup_date: string; pickup_time: string; customer_name: string; customer_phone: string; items: Item[]; subtotal: number; discount: number; total: number; payment_method: string; status: string; created_at: string };
type AdminProduct = { id: string; name: string; category: string; image: string; price: number; available: boolean; updatedAt: string | null };
type AdminCustomer = { id: string; name: string; phone: string; email: string | null; orderCount: number; totalSpent: number; lastOrderAt: string };
type View = 'dashboard' | 'orders' | 'menu' | 'customers' | 'newsletter';
const views: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  { id: 'orders', label: 'Pedidos', icon: ShoppingBag },
  { id: 'menu', label: 'Menú e inventario', icon: Utensils },
  { id: 'customers', label: 'Clientes', icon: Users },
  { id: 'newsletter', label: 'Boletín', icon: Megaphone },
];
const statusNames: Record<string, string> = { pending_payment: 'Esperando pago', pending_pickup: 'Pedido confirmado', paid: 'Pago confirmado', preparing: 'En preparación', onway: 'En camino', completed: 'Entregado', cancelled: 'Cancelado', failed: 'Pago rechazado', refunded: 'Reembolsado' };
const statusTone: Record<string, string> = { pending_payment: 'waiting', pending_pickup: 'waiting', paid: 'waiting', preparing: 'preparing', onway: 'onway', completed: 'done', cancelled: 'cancelled', failed: 'cancelled' };
const nextStatus: Record<string, { value: string; label: string; icon: typeof Package }> = {
  pending_pickup: { value: 'preparing', label: 'Empezar preparación', icon: Package }, paid: { value: 'preparing', label: 'Empezar preparación', icon: Package },
  preparing: { value: 'onway', label: 'Marcar en camino', icon: Truck }, onway: { value: 'completed', label: 'Marcar entregado', icon: Check },
};
const dateText = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
const todayKey = () => new Date().toLocaleDateString('en-CA');

export function ShakyAdminConsole() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [token, setToken] = useState('');
  const [view, setView] = useState<View>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [menu, setMenu] = useState<AdminProduct[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [customersTruncated, setCustomersTruncated] = useState(false);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [newsletterMeta, setNewsletterMeta] = useState<{ activeSubscribers: number; configured: boolean; testMode: boolean; previewAvailable: boolean; canSendCampaign: boolean } | null>(null);
  const [newsletterDraft, setNewsletterDraft] = useState({ subject: 'Novedades de Mr. Shaky', preheader: 'Sabores, novedades y promociones para tu próxima rutina.', title: '¡Hola, familia Shaky!', message: 'Tenemos novedades para acompañar tus metas.\n\nDescubre nuestros sabores y encuentra tu próximo favorito.', buttonText: 'Explorar el menú', buttonUrl: 'https://mr-shaky.apvadev.workers.dev/menu' });
  const [newsletterCampaignId, setNewsletterCampaignId] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { refreshAvailability } = useProductAvailability();

  const load = async (accessToken: string) => {
    setBusy(true); setError('');
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [ordersResponse, productsResponse, newsletterResponse] = await Promise.all([
        fetch('/api/admin/orders', { headers, cache: 'no-store' }),
        fetch('/api/admin/products', { headers, cache: 'no-store' }),
        fetch('/api/admin/newsletter', { headers, cache: 'no-store' }),
      ]);
      const [orderData, productData, newsletterData] = await Promise.all([ordersResponse.json(), productsResponse.json(), newsletterResponse.json()]) as [{ orders?: AdminOrder[]; error?: string }, { products?: AdminProduct[]; error?: string }, { activeSubscribers?: number; configured?: boolean; testMode?: boolean; previewAvailable?: boolean; canSendCampaign?: boolean; error?: string }];
      if (!ordersResponse.ok) throw new Error(orderData.error || 'No se pudieron cargar los pedidos.');
      if (!productsResponse.ok) throw new Error(productData.error || 'No se pudo cargar el menú.');
      if (!newsletterResponse.ok) throw new Error(newsletterData.error || 'No se pudo consultar el boletín.');
      setOrders(orderData.orders ?? []); setMenu(productData.products ?? []); setNewsletterMeta({ activeSubscribers: newsletterData.activeSubscribers ?? 0, configured: newsletterData.configured ?? false, testMode: newsletterData.testMode ?? false, previewAvailable: newsletterData.previewAvailable ?? false, canSendCampaign: newsletterData.canSendCampaign ?? false });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cargar el panel.'); }
    finally { setBusy(false); }
  };

  const loadCustomers = async (accessToken: string) => {
    setCustomersLoading(true);
    try {
      const response = await fetch('/api/admin/customers', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      const data = await response.json() as { customers?: AdminCustomer[]; truncated?: boolean; error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudieron cargar los clientes.');
      setCustomers(data.customers ?? []); setCustomersTruncated(data.truncated ?? false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los clientes.'); }
    finally { setCustomersLoading(false); }
  };

  const openView = (nextView: View) => {
    setView(nextView); setMobileMenuOpen(false);
    if (nextView === 'customers' && token) void loadCustomers(token);
  };

  const refreshView = () => {
    void load(token);
    if (view === 'customers') void loadCustomers(token);
  };

  const verifyAccessCode = async (code: string) => {
    if (code.length !== 6 || busy) return;
    setBusy(true); setError(''); setNotice('Verificando tu código…');
    try {
      const result = await insforge.auth.verifyOtp({ email: email.trim(), otp: code });
      if (result.error) throw new Error(result.error.message || 'No se pudo validar el código.');
      const accessToken = result.data?.accessToken;
      if (!accessToken) throw new Error('No recibimos una sesión válida.');
      const response = await fetch('/api/admin/orders', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      const data = await response.json() as { orders?: AdminOrder[]; error?: string };
      if (!response.ok) throw new Error(response.status === 401 ? 'Este correo todavía no tiene acceso administrativo.' : data.error || 'No se pudieron cargar los pedidos.');
      setToken(accessToken); setOrders(data.orders ?? []); await load(accessToken); setNotice('Sesión administrativa segura iniciada.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo iniciar sesión.'); setNotice(''); }
    finally { setBusy(false); }
  };

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (otpSent) { await verifyAccessCode(otp); return; }
    setBusy(true); setError('');
    try {
      const result = await insforge.auth.signInWithOtp({ email: email.trim() });
      if (result.error) throw new Error(result.error.message || 'No pudimos enviar el código.');
      setOtpSent(true); setNotice('Revisa tu correo: te enviamos un código de un solo uso.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo iniciar sesión.'); }
    finally { setBusy(false); }
  };

  const updateStatus = async (order: AdminOrder, status: string) => {
    setBusyId(order.id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ orderId: order.id, status }) });
      const data = await response.json() as { error?: string; notification?: { sent: number; failed: number; configured: boolean; subscribed: number; lookupFailed?: boolean } };
      if (!response.ok) throw new Error(data.error || 'No se pudo cambiar el estado.');
      setOrders(list => list.map(item => item.id === order.id ? { ...item, status } : item));
      const push = data.notification;
      const delivery = !push ? 'No se pudo comprobar el aviso.' : !push.configured ? 'Push no está configurado en el servidor.' : push.lookupFailed ? 'No se pudieron consultar las suscripciones push.' : !push.subscribed ? 'El cliente no activó avisos para este pedido.' : push.sent ? `El proveedor aceptó el aviso para ${push.sent} dispositivo(s).` : `El proveedor rechazó ${push.failed} aviso(s).`;
      setNotice(`${statusNames[status]} · ${delivery}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cambiar el estado.'); }
    finally { setBusyId(''); }
  };

  const deleteOrder = async (order: AdminOrder) => {
    if (!window.confirm(`¿Borrar definitivamente el pedido #${order.id.slice(0, 8).toUpperCase()} de ${order.customer_name}? Esta acción no se puede deshacer.`)) return;
    setBusyId(order.id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/orders', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ orderId: order.id }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudo borrar el pedido.');
      setOrders(list => list.filter(item => item.id !== order.id)); setNotice(`Pedido #${order.id.slice(0, 8).toUpperCase()} eliminado.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo borrar el pedido.'); }
    finally { setBusyId(''); }
  };

  const setAvailable = async (product: AdminProduct) => {
    const available = !product.available;
    setBusyId(product.id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/products', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ productId: product.id, available }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudo guardar la disponibilidad.');
      setMenu(list => list.map(item => item.id === product.id ? { ...item, available } : item));
      await refreshAvailability();
      setNotice(`${product.name}: ${available ? 'disponible en el menú' : 'marcado como agotado'}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el producto.'); }
    finally { setBusyId(''); }
  };

  const sendNewsletter = async (testOnly: boolean) => {
    if (newsletterBusy) return;
    if (!testOnly && !window.confirm(`¿Enviar “${newsletterDraft.subject}” a ${newsletterMeta?.activeSubscribers ?? 0} suscriptores activos?`)) return;
    const campaignId = newsletterCampaignId || crypto.randomUUID();
    setNewsletterCampaignId(campaignId); setNewsletterBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ ...newsletterDraft, campaignId, testOnly }) });
      const data = await response.json() as { error?: string; sent?: number; test?: boolean; truncated?: boolean };
      if (!response.ok) throw new Error(data.error || 'No se pudo enviar el boletín.');
      setNotice(data.test ? 'Vista previa enviada al correo interno del equipo.' : `Boletín enviado a ${data.sent ?? 0} suscriptores${data.truncated ? ' (límite de 10.000 destinatarios)' : ''}.`);
      setNewsletterCampaignId('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo enviar el boletín.'); }
    finally { setNewsletterBusy(false); }
  };

  const todayOrders = useMemo(() => orders.filter(order => new Date(order.created_at).toLocaleDateString('en-CA') === todayKey()), [orders]);
  const activeOrders = orders.filter(order => !['completed', 'cancelled', 'failed', 'refunded'].includes(order.status));
  const inProgress = orders.filter(order => ['preparing', 'onway'].includes(order.status));
  const revenueToday = todayOrders.filter(order => !['failed', 'cancelled', 'refunded'].includes(order.status)).reduce((total, order) => total + order.total, 0);
  const soldOutCount = menu.filter(product => !product.available).length;
  const categories = ['Todos', ...new Set(menu.map(product => product.category))];
  const query = search.trim().toLocaleLowerCase('es');
  const filteredOrders = orders.filter(order => `${order.id} ${order.customer_name} ${order.customer_phone} ${order.branch} ${order.items.map(item => item.name).join(' ')}`.toLocaleLowerCase('es').includes(query));
  const filteredProducts = menu.filter(product => (category === 'Todos' || product.category === category) && `${product.name} ${product.category}`.toLocaleLowerCase('es').includes(query));
  const chart = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - (6 - index));
    const key = date.toLocaleDateString('en-CA');
    const sales = orders.filter(order => new Date(order.created_at).toLocaleDateString('en-CA') === key && !['failed', 'cancelled', 'refunded'].includes(order.status)).reduce((total, order) => total + order.total, 0);
    return { key, label: date.toLocaleDateString('es-CO', { weekday: 'short' }), sales };
  });
  const chartMax = Math.max(1, ...chart.map(day => day.sales));

  const orderCards = (list: AdminOrder[]) => list.length ? <div className="ac-order-list">{list.map(order => {
    const next = nextStatus[order.status]; const Icon = next?.icon;
    return <article className="ac-order" key={order.id}>
      <header><span className="ac-order-id">#{order.id.slice(0, 8).toUpperCase()}</span><span className={`ac-status ${statusTone[order.status] || ''}`}>{statusNames[order.status] || order.status}</span><time>{dateText(order.pickup_date)} · {order.pickup_time}</time></header>
      <div className="ac-customer"><b>{order.customer_name}</b><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a><span>{order.branch}</span></div>
      <ul>{order.items.map((item, index) => <li key={`${item.name}-${index}`}><span><b>{item.qty}×</b> {item.name}</span></li>)}</ul>
      <footer><strong>{money(order.total)}</strong><div className="ac-order-actions">{order.status === 'pending_payment' ? <small>Esperando confirmación de Wompi</small> : next && Icon ? <button className="ac-action" disabled={busyId === order.id} onClick={() => void updateStatus(order, next.value)}><Icon size={16}/>{next.label}</button> : <small>{order.status === 'completed' ? 'Pedido finalizado' : statusNames[order.status]}</small>}<button className="ac-delete" disabled={busyId === order.id} onClick={() => void deleteOrder(order)} aria-label={`Borrar pedido ${order.id.slice(0, 8)}`}><Trash2 size={15}/>Borrar</button></div></footer>
    </article>;
  })}</div> : <div className="ac-empty"><Package size={28}/><b>No encontramos pedidos</b><span>Cuando entren pedidos, podrás gestionarlos aquí.</span></div>;

  if (!token) return <main className="ac-login-shell">
    <header className="ac-login-brand"><Link href="/" aria-label="Volver a Mr. Shaky"><img src="/mascot.png" alt=""/><b>MR.<br/>SHAKY</b></Link><span>PANEL ADMINISTRATIVO</span></header>
    <div className="ac-melt" aria-hidden="true"/>
    <section className="ac-login-card">
      <aside className="ac-login-story"><span>ADMINISTRACIÓN</span><h1>Controla el<br/><em>ritmo del negocio.</em></h1><p>Pedidos, menú y disponibilidad en un solo lugar. Diseñado para el equipo Mr. Shaky.</p><div className="ac-login-benefit"><ShoppingBag/><div><b>Pedidos</b><small>Estados, recogida y avisos al cliente.</small></div></div><div className="ac-login-benefit"><Utensils/><div><b>Menú</b><small>Precios, categorías y agotados.</small></div></div><div className="ac-login-benefit"><Activity/><div><b>Actividad real</b><small>Resumen calculado desde tus pedidos.</small></div></div></aside>
      <form className="ac-login-form" onSubmit={signIn}><span className="ac-login-kicker">ACCESO DEL EQUIPO</span><h2>{otpSent ? <>Revisa tu <em>correo</em></> : <>Inicia <em>sesión</em></>}</h2><p>{otpSent ? `Escribe el código de seis dígitos enviado a ${email}.` : 'Entra con tu correo autorizado. Te enviaremos un código de un solo uso.'}</p>
        {!otpSent ? <label>Correo electrónico<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="equipo@mrshaky.com"/></label> : <div className="ac-otp-block"><span>CÓDIGO DE ACCESO</span><InputOTP maxLength={6} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={value=>{setOtp(value);setError('');setNotice('')}} onComplete={value=>void verifyAccessCode(value)} disabled={busy} aria-label="Código de acceso de seis dígitos"><InputOTPGroup className="ac-otp-group">{Array.from({length:6},(_,index)=><InputOTPSlot key={index} index={index} className="ac-otp-slot"/>)}</InputOTPGroup></InputOTP><small>{busy ? <><LoaderCircle className="ac-spin"/> Verificando código…</> : 'Al completar los seis dígitos, iniciaremos sesión.'}</small></div>}
        {!otpSent&&<button className="ac-primary" disabled={busy}>{busy ? <LoaderCircle className="ac-spin"/> : <>Enviar código<ArrowRight size={19}/></>}</button>}
        {otpSent&&<button type="button" className="ac-login-back" onClick={()=>{setOtpSent(false);setOtp('');setNotice('');setError('')}}>Usar otro correo</button>}
        {notice&&<p className="ac-notice" role="status">{notice}</p>}{error&&<p className="ac-error" role="alert">{error}</p>}
        <small className="ac-login-security">Acceso limitado a correos autorizados. El código caduca y se usa una sola vez.</small>
      </form>
    </section>
  </main>;

  const logout = () => { setToken(''); setOrders([]); setMenu([]); setCustomers([]); void insforge.auth.signOut(); };
  const greeting = view === 'dashboard' ? 'Resumen del negocio' : view === 'orders' ? 'Gestión de pedidos' : view === 'menu' ? 'Menú e inventario' : 'Directorio de clientes';
  return <main className="ac-shell">
    {mobileMenuOpen && <button className="ac-drawer-scrim" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)} />}
    <aside className={`ac-sidebar${mobileMenuOpen ? ' is-open' : ''}`}><div className="ac-drawer-brand-row"><Link className="ac-brand" href="/" aria-label="Mr. Shaky"><img src="/mascot.png" alt=""/><span><b>MR. SHAKY</b><small>ADMIN</small></span></Link><button className="ac-drawer-close" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)}><X size={20}/></button></div><span className="ac-side-label">GESTIÓN</span><nav>{views.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'active' : ''} onClick={() => openView(id)}><Icon size={18}/>{label}{id === 'orders'&&activeOrders.length>0&&<i>{activeOrders.length}</i>}</button>)}</nav><div className="ac-side-bottom"><span className="ac-online"><i/>Sistema operativo</span><button onClick={logout}><LogOut size={17}/>Cerrar sesión</button></div></aside>
    <div className="ac-main"><header className="ac-mobile-topbar"><button aria-label="Abrir menú" onClick={() => setMobileMenuOpen(true)}><MenuIcon size={22}/></button><Link href="/admin" className="ac-mobile-brand" onClick={() => openView('dashboard')}><img src="/mascot.png" alt=""/><span><b>MR. SHAKY</b><small>ADMIN</small></span></Link><button className="ac-mobile-bell" aria-label={`Ver pedidos; ${activeOrders.length} activos`} onClick={() => openView('orders')}><Bell size={21}/>{activeOrders.length > 0 && <i>{activeOrders.length > 9 ? '9+' : activeOrders.length}</i>}</button></header><header className="ac-topbar"><label className="ac-search"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Buscar pedidos, clientes o productos…" aria-label="Buscar pedidos, clientes o productos"/><kbd>⌘ K</kbd></label><div className="ac-profile"><span className="ac-avatar">{email.trim().slice(0,1).toUpperCase()}</span><span><b>Equipo Mr. Shaky</b><small>Administrador</small></span><button className="ac-top-logout" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={17}/></button></div></header>
      <div className="ac-melt ac-melt-content" aria-hidden="true"/>
      <section className="ac-content"><header className="ac-page-head"><div><span className="ac-eyebrow">PANEL ADMINISTRATIVO</span><h1>{greeting}<em>.</em></h1><p>Todo lo importante de tu operación, claro y al día.</p></div><button className="ac-refresh" disabled={busy||customersLoading} onClick={refreshView}><RefreshCw size={16}/>Actualizar</button></header>
        {(view === 'orders' || view === 'menu' || view === 'customers') && <label className="ac-mobile-search"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder={view === 'orders' ? 'Buscar pedidos o clientes…' : view === 'menu' ? 'Buscar productos…' : 'Buscar por nombre o teléfono…'} aria-label={view === 'orders' ? 'Buscar pedidos o clientes' : view === 'menu' ? 'Buscar productos' : 'Buscar clientes por nombre o teléfono'}/></label>}
        {notice&&<p className="ac-notice ac-wide-message" role="status"><Bell size={16}/>{notice}</p>}{error&&<p className="ac-error ac-wide-message" role="alert">{error}</p>}
        {view === 'dashboard' && <>
          <div className="ac-metrics">
            <Metric icon={ShoppingBag} label="Pedidos hoy" value={todayOrders.length.toString()} hint={`${activeOrders.length} activos`} tone="yellow"/>
            <Metric icon={CircleDollarSign} label="Ventas hoy" value={money(revenueToday)} hint="Pedidos no anulados"/>
            <Metric icon={Package} label="En preparación" value={inProgress.length.toString()} hint="Preparación y camino"/>
            <Metric icon={Boxes} label="Agotados" value={soldOutCount.toString()} hint={`${menu.length - soldOutCount} disponibles`}/>
          </div>
          <div className="ac-dashboard-grid"><section className="ac-panel ac-sales"><header><div><h2>Ventas de los últimos días</h2><p>Con base en pedidos guardados</p></div><span><CalendarDays size={15}/>7 días</span></header><div className="ac-chart" role="img" aria-label="Ventas por día de los últimos siete días">{chart.map(day=><div className="ac-chart-day" key={day.key}><b>{day.sales ? money(day.sales) : '$0'}</b><span className="ac-bar-wrap"><i style={{height:`${Math.max(day.sales ? 9 : 3, day.sales / chartMax * 100)}%`}}/></span><small>{day.label}</small></div>)}</div></section>
            <section className="ac-panel ac-stock-summary"><header><div><h2>Disponibilidad del menú</h2><p>Actualizada desde inventario</p></div><Boxes size={19}/></header><strong>{soldOutCount}<small>agotados</small></strong><div className="ac-stock-track"><i style={{width:`${menu.length ? (menu.length-soldOutCount)/menu.length*100 : 0}%`}}/></div><Link href="#menu" onClick={event=>{event.preventDefault();setView('menu')}}>Gestionar productos <ArrowRight size={15}/></Link></section></div>
          <section className="ac-panel ac-recent"><header><div><h2>Pedidos recientes</h2><p>Los últimos pedidos recibidos</p></div><button onClick={()=>setView('orders')}>Ver todos <ArrowRight size={15}/></button></header>{orderCards(orders.slice(0, 5))}</section>
        </>}
        {view === 'orders' && <section className="ac-panel ac-page-panel"><header><div><h2>Pedidos</h2><p>Actualiza el proceso y consulta la recogida.</p></div><span className="ac-result-count">{filteredOrders.length} pedidos</span></header>{orderCards(filteredOrders)}</section>}
        {view === 'customers' && <section className="ac-panel ac-page-panel ac-customers-panel"><header><div><h2>Clientes</h2><p>Personas identificadas por su teléfono, ordenadas por nombre.</p></div><span className="ac-result-count">{customers.length} clientes · A–Z</span></header>{customersLoading?<div className="ac-empty"><LoaderCircle className="ac-spin"/><b>Cargando clientes…</b></div>:<>{customersTruncated&&<p className="ac-customers-note">Mostrando clientes de los últimos 10.000 pedidos.</p>}<div className="ac-customer-list">{customers.filter(customer => `${customer.name} ${customer.phone} ${customer.email ?? ''}`.toLocaleLowerCase('es').includes(query)).map(customer=><article className="ac-customer-card" key={customer.id}><span className="ac-customer-avatar">{customer.name.trim().slice(0,1).toLocaleUpperCase('es') || '?'}</span><div className="ac-customer-identity"><b>{customer.name}</b><a href={`tel:${customer.phone}`}><Phone size={14}/>{customer.phone}</a>{customer.email&&<a href={`mailto:${customer.email}`}><Mail size={14}/>{customer.email}</a>}</div><div className="ac-customer-stats"><span><small>Pedidos</small><b>{customer.orderCount}</b></span><span><small>Compras acumuladas</small><b>{money(customer.totalSpent)}</b></span><span><small>Última compra</small><b>{new Date(customer.lastOrderAt).toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})}</b></span></div></article>)}</div>{customers.filter(customer => `${customer.name} ${customer.phone} ${customer.email ?? ''}`.toLocaleLowerCase('es').includes(query)).length===0&&<div className="ac-empty"><Users size={25}/><b>{customers.length?'No encontramos ese cliente':'Aún no hay clientes'}</b><span>{customers.length?'Prueba con otro nombre, correo o teléfono.':'Los clientes aparecerán al recibir pedidos.'}</span></div>}</>}</section>}
        {view === 'newsletter' && <section className="ac-newsletter-layout"><article className="ac-panel ac-newsletter-editor"><header><div><h2>Boletín de información</h2><p>Redacta y revisa el correo antes de enviarlo.</p></div><span className="ac-result-count">{newsletterMeta?.activeSubscribers ?? 0} suscriptores</span></header>{newsletterMeta?.testMode&&<p className="ac-newsletter-banner"><Bell size={16}/>{newsletterMeta.previewAvailable?'Modo de prueba: las vistas previas llegan únicamente al equipo. El envío a clientes requiere un remitente verificado y desactivar el destino de pruebas.':'El remitente está en modo de prueba. Configura un correo interno para poder enviarte una vista previa.'}</p>}{newsletterMeta?.configured&&!newsletterMeta.canSendCampaign&&!newsletterMeta.testMode&&<p className="ac-newsletter-banner warning">El remitente actual no usa un dominio propio. Verifícalo en Resend para enviar a clientes; mientras tanto puedes preparar el boletín y usar la vista previa.</p>}{!newsletterMeta?.configured&&<p className="ac-newsletter-banner warning">El servicio de correo aún no está configurado. Puedes preparar el borrador y ver cómo quedará.</p>}<label>Asunto<input maxLength={120} value={newsletterDraft.subject} onChange={event=>setNewsletterDraft(draft=>({...draft,subject:event.target.value}))}/></label><label>Texto de vista previa<input maxLength={160} value={newsletterDraft.preheader} onChange={event=>setNewsletterDraft(draft=>({...draft,preheader:event.target.value}))}/></label><label>Título del boletín<input maxLength={120} value={newsletterDraft.title} onChange={event=>setNewsletterDraft(draft=>({...draft,title:event.target.value}))}/></label><label>Mensaje<textarea maxLength={5000} rows={7} value={newsletterDraft.message} onChange={event=>setNewsletterDraft(draft=>({...draft,message:event.target.value}))}/></label><div className="ac-newsletter-cta-fields"><label>Texto del botón<input maxLength={48} value={newsletterDraft.buttonText} onChange={event=>setNewsletterDraft(draft=>({...draft,buttonText:event.target.value}))}/></label><label>Enlace HTTPS<input type="url" value={newsletterDraft.buttonUrl} onChange={event=>setNewsletterDraft(draft=>({...draft,buttonUrl:event.target.value}))}/></label></div><div className="ac-newsletter-actions">{newsletterMeta?.testMode&&<button className="ac-secondary" disabled={newsletterBusy||!newsletterMeta.configured||!newsletterMeta.previewAvailable} onClick={()=>void sendNewsletter(true)}>{newsletterBusy?<LoaderCircle className="ac-spin"/>:<Mail size={16}/>}Enviar prueba al equipo</button>}<button className="ac-primary" disabled={newsletterBusy||!newsletterMeta?.canSendCampaign||!newsletterMeta.activeSubscribers} onClick={()=>void sendNewsletter(false)}>{newsletterBusy?<LoaderCircle className="ac-spin"/>:<Send size={17}/>}Enviar a suscriptores</button></div><small className="ac-newsletter-legal">Solo reciben el correo las personas con una suscripción activa. Cada mensaje incluye cancelar suscripción.</small></article><aside className="ac-newsletter-preview-wrap"><div className="ac-newsletter-preview-label"><span>VISTA PREVIA</span><b>Así lo verá tu comunidad</b></div><article className="ac-newsletter-preview"><header><b>MR. SHAKY</b><small>NUTRIBAR · COMIDA QUE IMPULSA</small></header><div className="ac-newsletter-preview-body"><small>{newsletterDraft.preheader||'Vista previa del correo'}</small><h2>{newsletterDraft.title||'Título del boletín'}</h2><p>{newsletterDraft.message||'Escribe aquí el mensaje para tu comunidad.'}</p>{newsletterDraft.buttonText&&<span>{newsletterDraft.buttonText}<ArrowRight size={15}/></span>}<footer>Recibes este correo porque te suscribiste al boletín de Mr. Shaky. <u>Cancelar suscripción</u></footer></div></article></aside></section>}
        {view === 'menu' && <section className="ac-panel ac-menu-panel"><header><div><h2>Productos del menú</h2><p>Los cambios se aplican al menú y al checkout.</p></div><span className="ac-result-count">{menu.length-soldOutCount} disponibles · {soldOutCount} agotados</span></header><div className="ac-categories">{categories.map(item=><button key={item} className={category===item?'active':''} onClick={()=>setCategory(item)}>{item}</button>)}</div><div className="ac-products">{filteredProducts.map(product=><article className={`ac-product ${product.available?'':'is-sold-out'}`} key={product.id}><div className="ac-product-photo"><img src={product.image} alt=""/>{!product.available&&<span>AGOTADO</span>}</div><div className="ac-product-info"><small>{product.category}</small><b>{product.name}</b><strong>{money(product.price)}</strong></div><div className="ac-product-control"><span className={`ac-product-state ${product.available?'':'sold'}`}><i/>{product.available?'Disponible':'Agotado'}</span><button className="ac-stock-toggle" disabled={busyId===product.id} onClick={()=>void setAvailable(product)}>{busyId===product.id?<LoaderCircle className="ac-spin" size={16}/>:product.available?'Marcar como agotado':'Reponer producto'}</button></div></article>)}</div>{filteredProducts.length===0&&<div className="ac-empty"><Search size={24}/><b>Sin resultados</b><span>Prueba con otro nombre o categoría.</span></div>}</section>}
        <footer className="ac-footer"><Sparkles size={14}/> Control claro, comida brutal. <span>Los pedidos y el inventario se guardan en la base protegida.</span></footer>
      </section>
    </div>
    <nav className="ac-mobile-bottom" aria-label="Navegación administrativa"><button className={view === 'dashboard' ? 'active' : ''} onClick={() => openView('dashboard')}><LayoutDashboard size={19}/><span>Inicio</span></button><button className={view === 'orders' ? 'active' : ''} onClick={() => openView('orders')}><ShoppingBag size={19}/><span>Pedidos</span></button><button className={view === 'menu' ? 'active' : ''} onClick={() => openView('menu')}><Utensils size={19}/><span>Menú</span></button><button className={view === 'customers' ? 'active' : ''} onClick={() => openView('customers')}><Users size={19}/><span>Clientes</span></button><button onClick={() => setMobileMenuOpen(true)}><Ellipsis size={21}/><span>Más</span></button></nav>
  </main>;
}

function Metric({ icon: Icon, label, value, hint, tone = '' }: { icon: typeof Package; label: string; value: string; hint: string; tone?: string }) {
  return <article className={`ac-metric ${tone}`}><span className="ac-metric-icon"><Icon size={20}/></span><div><small>{label}</small><b>{value}</b><em>{hint}</em></div><ArrowUpRight className="ac-metric-arrow" size={17}/></article>;
}
