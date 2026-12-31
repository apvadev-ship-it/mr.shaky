"use client";
import Link from 'next/link';
import { ArrowRight, Scale, Plus } from 'lucide-react';
import { products } from '@/lib/demo-data';
import { money } from '@/app/data';
import { ProductCard } from '@/app/ui';
import { useShaky } from '@/components/shaky-store';
import { useProductAvailability } from '@/components/product-availability';

export function MenuPreviewSection() {
  const { compare, favorites, setCompareOpen, setProductId, toggleCompare, toggleFavorite, add } = useShaky();
  const { soldOutIds } = useProductAvailability();
  const featured = ['pollo', 'wrap', 'beef', 'shake'].map(id => products.find(p => p.id === id)!);
  return (
    <>
      <section className="menu-light home-menu-preview" id="menu">
        <div className="shell">
        <div className="section-head">
          <div><div className="eyebrow">EL COMBUSTIBLE DE TUS METAS</div><h2>NUESTRO <em>MENÚ</em></h2><p>Ingredientes reales. Todo el sabor. Cero excusas.</p></div>
          <button className="outline compare-button" onClick={() => setCompareOpen(true)}><Scale size={17} />Comparar <span className="compare-count">({compare.length}/3)</span></button>
        </div>
        <div className="product-grid home-menu-desktop-products">{featured.map(p => (
          <article className="product home-menu-desktop-card" key={`desktop-${p.id}`}>
            <button className="home-menu-desktop-image" onClick={() => setProductId(p.id)} aria-label={`Ver ${p.name}`}>
              <img src={p.image} alt={p.name} />
            </button>
            <div className="home-menu-desktop-body">
              <button className="home-menu-desktop-name" onClick={() => setProductId(p.id)}>{p.name}</button>
              <p>{p.description}</p>
              <div className="home-menu-desktop-rating"><span aria-label="5 estrellas">★★★★★</span> {p.rating} <small>({p.reviews})</small></div>
              <div className="home-menu-desktop-bottom">
                <strong>{money(p.price)}</strong>
                {soldOutIds.has(p.id) ? <span className="home-menu-sold-out">Agotado</span> : <button onClick={() => add(p.id)} aria-label={`Agregar ${p.name} al pedido`}><Plus size={20} /></button>}
              </div>
            </div>
          </article>
        ))}</div>
        <div className="product-grid home-menu-mobile-products">{featured.map(p => (
          <ProductCard
            key={p.id}
            p={p}
            favorite={favorites.includes(p.id)}
            compared={compare.includes(p.id)}
            onFavorite={() => toggleFavorite(p.id)}
            onCompare={() => toggleCompare(p.id)}
            onAdd={() => add(p.id)}
            onDetail={() => setProductId(p.id)}
          />
        ))}</div>
        <Link className="outline more" href="/menu">Ver más <ArrowRight size={18} /></Link>
        </div>
      </section>
    </>
  );
}
