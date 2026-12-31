"use client";
import { useState } from 'react';
import { Check, Star, MessageSquare, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { products, money } from '@/lib/demo-data';
import { ProductDetail, CompareView } from './shaky-product-dialog';
import { Choice } from './shaky-shared';
import { useShaky } from './shaky-store';
import { useProductAvailability } from './product-availability';

function Review({ r }: { r: { id?: string; name: string; stars: number; text: string } }) {
  const initials = r.name.trim().split(/\s+/).slice(0, 2).map(n => n.charAt(0)).join('');
  return <article className="review shaky-review-card">
    <header className="review-author"><span className="review-avatar" aria-hidden="true">{initials}</span><div><strong>{r.name}</strong><small>{r.id?.startsWith('r') ? 'Opinión de muestra' : 'Opinión guardada en este navegador'}</small></div><MessageSquare size={18} className="review-comment-icon" aria-hidden="true" /></header>
    <div className="review-stars" aria-label={`${r.stars} de 5 estrellas`}>{[1,2,3,4,5].map(n => <Star key={n} size={16} fill={n <= r.stars ? 'currentColor' : 'none'} className={n <= r.stars ? 'filled' : ''} aria-hidden="true" />)}<span aria-hidden="true">{r.stars}.0</span></div>
    <blockquote>{r.text}</blockquote>
  </article>;
}

export function ShakyDialogs() {
  const { soldOutIds } = useProductAvailability();
  const { add, compare, compareOpen, setCompareOpen, productId, setProductId, favorites, toggleFavorite, orderOpen, setOrderOpen, order, reviewOpen, setReviewOpen, reviews, addReview } = useShaky();
  const detail = products.find(p => p.id === productId);
  const [reviewName, setReviewName] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [stars, setStars] = useState('5');
  return (
    <>
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="shaky-modal wide-modal">
          <DialogTitle>Compara tus favoritos</DialogTitle>
          <DialogDescription>Selecciona hasta 3 productos desde el menú.</DialogDescription>
          <CompareView items={products.filter(p => compare.includes(p.id))} onAdd={add} onClose={() => setCompareOpen(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={!!detail} onOpenChange={open => { if (!open) setProductId(null) }}>
        <DialogContent className="shaky-modal">
          <DialogTitle>{detail?.name || 'Producto'}</DialogTitle>
          <DialogDescription>Ingredientes y nutrición por porción.</DialogDescription>
          {detail && <ProductDetail key={detail.id} p={detail} soldOut={soldOutIds.has(detail.id)} favorite={favorites.includes(detail.id)} onFavorite={() => toggleFavorite(detail.id)} onClose={() => setProductId(null)} onAdd={qty => { for (let i = 0; i < qty; i++) add(detail.id); setProductId(null) }} />}
        </DialogContent>
      </Dialog>
      <Dialog open={orderOpen} onOpenChange={setOrderOpen}>
        <DialogContent className="home-legacy shaky-dialog">
          <DialogTitle>¡PEDIDO PROGRAMADO!</DialogTitle>
          <DialogDescription>
            {order?.paymentMethod === 'cash'
              ? 'Pagas en efectivo al recoger en la sucursal.'
              : 'Tu pago en línea se está confirmando. Te avisaremos apenas se acredite.'}
          </DialogDescription>
          {order && <div className="order-confirm">
            <div className="success-icon"><Check /></div>
            <h3>Pedido #{order.id.slice(0, 8)}</h3>
            <p>{order.branch}<br />{order.date} · {order.time}</p>
            <ul>{order.items.map(i => <li key={i.name}>{i.qty} × {i.name}</li>)}</ul>
            {order.discount > 0 && <p className="fineprint">Cupón {order.couponCode} · -{money(order.discount)}</p>}
            <strong>Total: {money(order.total)}</strong>
            <button className="btn" onClick={() => setOrderOpen(false)}>Listo <Check size={18} /></button>
          </div>}
        </DialogContent>
      </Dialog>
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="home-legacy shaky-dialog review-dialog">
          <DialogTitle>La familia Shaky opina</DialogTitle>
          <DialogDescription>Cuéntanos cómo fue tu experiencia. Las opiniones de muestra ilustran el diseño; las nuevas se guardan solo en este navegador.</DialogDescription>
          <div className="all-reviews">{reviews.map(r => <Review key={r.id} r={r} />)}</div>
          <form className="review-form" onSubmit={e => { e.preventDefault(); if (!reviewName.trim() || !reviewText.trim()) return; addReview(reviewName.trim(), reviewText.trim(), Number(stars)); setReviewName(''); setReviewText('') }}>
            <h3>Tu experiencia cuenta</h3>
            <label className="field"><span>Nombre</span><input required maxLength={40} value={reviewName} onChange={e => setReviewName(e.target.value)} /></label>
            <Choice label="Puntuación" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map(n => ({ value: String(n), label: `${n} ${n === 1 ? 'estrella' : 'estrellas'}` }))} />
            <label className="field full"><span>Tu opinión</span><textarea required minLength={8} maxLength={500} value={reviewText} onChange={e => setReviewText(e.target.value)} /></label>
            <button className="btn" type="submit">Guardar mi opinión <ArrowRight size={17} aria-hidden="true" /></button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
export { Review };
