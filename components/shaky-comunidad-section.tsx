"use client";
import { ArrowUpRight, ArrowRight, Headphones, Star, MessageSquare } from 'lucide-react';
import { spotifyPlaylistId } from '@/lib/demo-data';
import { Review } from '@/components/shaky-dialogs';
import { useShaky } from '@/components/shaky-store';

export function ComunidadSection() {
  const { reviews, setReviewOpen } = useShaky();
  const avgRating = (reviews.reduce((a, r) => a + r.stars, 0) / reviews.length).toFixed(1);
  return (
    <section className="community light" id="comunidad">
      <div className="wrap community-grid">
        <div>
          <div className="section-head">
            <div>
              <div className="tool-heading"><Headphones /><span className="eyebrow">DALE PLAY A TU RUTINA</span></div>
              <h2>MURO MUSICAL</h2>
              <p>La comida está lista. Que suene tu próxima repetición.</p>
            </div>
          </div>
          {spotifyPlaylistId ? (
            <iframe title="Playlist oficial de Mr. Shaky en Spotify" className="spotify-frame" src={`https://open.spotify.com/embed/playlist/${spotifyPlaylistId}`} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
          ) : (
            <div className="music-card">
              <div className="music-art"><Headphones size={55} /></div>
              <div>
                <span className="eyebrow">MR. SHAKY GYM MIX</span>
                <h3>Tu energía<br />tiene soundtrack.</h3>
                <p>La playlist oficial llegará pronto.</p>
                <a href="https://open.spotify.com/search/workout/playlists" target="_blank" rel="noreferrer" className="btn">Explorar Spotify <ArrowUpRight size={17} /></a>
              </div>
            </div>
          )}
        </div>
        <div className="shaky-reviews-panel">
          <div className="section-head">
            <div><span className="reviews-eyebrow">EXPERIENCIAS QUE SUMAN</span><h2>LA FAMILIA SHAKY</h2></div>
            <button className="review-link" onClick={() => setReviewOpen(true)}>Ver todas <ArrowUpRight size={16} /></button>
          </div>
          <div className="reviews-summary"><strong>{reviews.length ? avgRating : '—'}<small>/ 5</small></strong><div><div className="review-stars" aria-label="Promedio de las opiniones mostradas">{[1,2,3,4,5].map(n => <Star key={n} size={15} fill={n <= Math.round(Number(avgRating)) ? 'currentColor' : 'none'} aria-hidden="true" />)}</div><p>{reviews.length} opiniones · incluye ejemplos de la demo</p></div></div>
          <div className="review-grid">{reviews.slice(-2).reverse().map(r => <Review key={r.id} r={r} />)}</div>
          <button className="text-button reviews-write" onClick={() => setReviewOpen(true)}><MessageSquare size={17} /> Cuéntanos tu experiencia <ArrowRight size={17} /></button>
        </div>
      </div>
    </section>
  );
}
