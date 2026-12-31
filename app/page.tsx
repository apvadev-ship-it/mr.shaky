"use client";
import Link from 'next/link';
import { ArrowUpRight, Leaf, Dumbbell, Timer, Heart, Calculator, CalendarDays, Utensils } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MenuPreviewSection } from '@/components/shaky-menu-preview';
import { PopularSection } from '@/components/shaky-popular-section';
import { ComunidadSection } from '@/components/shaky-comunidad-section';
import { FeatureBanners } from '@/components/shaky-feature-banners';
import { LocationSection, NewsletterSection } from '@/components/shaky-footer-extras';

const QUICK_LINKS: [LucideIcon, string, string, string][] = [
  [Calculator, 'Calcula tus macros', 'Descubre lo que tu cuerpo necesita.', '/calculadoras'],
  [Dumbbell, 'Quiz', 'Cuéntanos qué entrenaste hoy.', '/quiz'],
  [CalendarDays, 'Programa tu pedido', 'Tú entrenas. Nosotros cocinamos.', '/checkout'],
  [Utensils, 'Explora el menú', 'Comer bien también sabe brutal.', '/menu'],
];

function HomeContent() {
  return (
    <>
      <div className="home-legacy">
      <section className="hero wrap">
        <div className="hero-copy">
          <div className="eyebrow">COMIDA REAL. OBJETIVOS REALES.</div>
          <h1>ENTRENA.<br />COME.<br /><em>LOGRA.</em></h1>
          <p>Platos deliciosos, balanceados y listos<br /> cuando los necesitas.</p>
          <div className="actions">
            <Link className="btn" href="/menu">Haz tu pedido <ArrowUpRight size={20} /></Link>
            <Link className="btn outline" href="/menu">Explorar menú</Link>
          </div>
          <div className="benefits">
            <span><Leaf />Ingredientes<br /> reales</span>
            <span><Dumbbell />Nutrición<br /> balanceada</span>
            <span><Timer />Listo en<br /> minutos</span>
            <span><Heart />Sabor sin<br /> culpa</span>
          </div>
        </div>
        <div className="hero-art">
          <img src="/hero-bowl.png" alt="Gran bowl de pollo con arroz, aguacate y vegetales" fetchPriority="high" />
        </div>
      </section>
      <div className="melt melt-hero" />

      <section className="quick light">
        <div className="wrap">
          <div className="section-head">
            <div><h2>¿QUÉ QUIERES HACER HOY?</h2><p>Tu rutina, tu comida, tu ritmo.</p></div>
            <span className="eyebrow">HECHO PARA TI ↗</span>
          </div>
          <div className="quick-grid">{QUICK_LINKS.map(([Icon, t, d, href]) => (
            <Link className="quick-card" href={href} key={href}><Icon /><ArrowUpRight className="corner" /><h3>{t}</h3><p>{d}</p></Link>
          ))}</div>
        </div>
      </section>

      <PopularSection />
      </div>
      <MenuPreviewSection />
      <div className="home-legacy">
      <FeatureBanners />
      <div className="melt melt-community" />
      <ComunidadSection />
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <main id="inicio"><HomeContent /></main>
      <div className="home-legacy">
        <LocationSection />
        <NewsletterSection />
      </div>
    </>
  );
}
