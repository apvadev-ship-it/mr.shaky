"use client";
import { useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { products, money } from '@/lib/demo-data';
import { useShaky } from '@/components/shaky-store';

export function PopularSection() {
  const { setCompareOpen, setProductId } = useShaky();
  const trackRef = useRef<HTMLDivElement>(null);
  const [slide,setSlide]=useState(0);
  const showSlide=(index:number)=>{
    const el=trackRef.current;
    if(!el)return;
    const card=el.children[index] as HTMLElement;
    el.scrollTo({left:card.offsetLeft-(el.children[0] as HTMLElement).offsetLeft,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };

  return (
    <section className="popular light">
      <div className="wrap popular-grid">
        <div className="popular-track" ref={trackRef} onScroll={e=>{const el=e.currentTarget;setSlide(Math.min(2,Math.round(el.scrollLeft/(el.clientWidth+12))))}}>
          <div className="compare-teaser">
            <span className="eyebrow">ELIGE CON TODO CLARO</span>
            <h3>COMPARA<br />TUS FAVORITOS</h3>
            <p>Hasta 3 productos, lado a lado.</p>
            <div className="mini-images">{products.slice(0, 3).map(p => <img src={p.image} alt={p.name} key={p.id} loading="lazy" />)}</div>
            <button className="btn" onClick={() => setCompareOpen(true)}>Comparar ahora <ArrowRight size={17} /></button>
          </div>
          {[products[0], products[3]].map((p, i) => (
            <div className={`popular-item popular-${p.id} popular-feature`} key={p.id}>
              <button className="popular-feature-photo" onClick={()=>setProductId(p.id)} aria-label={`Ver ${p.name}`}><img src={p.image} alt={p.name} loading="lazy"/><span>{i?'BEBIDA MÁS POPULAR':'COMIDA MÁS POPULAR'}</span></button>
              <div className="popular-feature-copy">
                <span className="popular-feature-kicker">{i ? 'TU PAUSA SABE MEJOR' : 'EL FAVORITO DE LA CASA'}</span>
                <h4>{p.name}</h4>
                <div className="rating">★★★★★ <span>{p.rating} ({p.reviews})</span></div>
                <p>{p.description}</p>
                <div className="popular-feature-bottom"><strong>{money(p.price)}</strong><button className="popular-feature-detail" onClick={() => setProductId(p.id)} aria-label={`Ver detalle de ${p.name}`}><ArrowUpRight size={21}/></button></div>
              </div>
            </div>
          ))}
        </div>
        <div className="popular-controls" aria-label="Tarjetas destacadas">
          <button type="button" aria-label="Tarjeta anterior" disabled={slide===0} onClick={()=>showSlide(slide-1)}><ChevronLeft size={19}/></button>
          <div>{['Comparar favoritos','Comida popular','Bebida popular'].map((label,i)=><button key={label} type="button" aria-label={`Mostrar ${label}`} aria-pressed={slide===i} className={slide===i?'active':''} onClick={()=>showSlide(i)}/>)}</div>
          <button type="button" aria-label="Tarjeta siguiente" disabled={slide===2} onClick={()=>showSlide(slide+1)}><ChevronRight size={19}/></button>
        </div>
      </div>
    </section>
  );
}
