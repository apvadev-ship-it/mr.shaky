import { ExternalLink } from 'lucide-react';

// Public posts verified on the profile; embeds remain hosted by Instagram.
const posts=['DUJH2ZOETh1','DdeCiBJxgKL','DdZDyqeRKVB','DdWzP3IRl31','DdExYqfRGAW','Dctd8Q6xBx_'];
export function InstagramFeed(){return <section className="instagram-real-feed" aria-label="Publicaciones reales de Mr. Shaky en Instagram">
  <div className="instagram-embed-track">{posts.map((id,i)=><article key={id}><iframe src={`https://www.instagram.com/reel/${id}/embed/`} title={`Publicación ${i+1} de @mr_shaky_nutribar`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture"/><a href={`https://www.instagram.com/reel/${id}/`} target="_blank" rel="noreferrer">Ver publicación en Instagram <ExternalLink size={15}/></a></article>)}</div>
  <p className="instagram-embed-note">Publicaciones de @mr_shaky_nutribar. Desliza para explorar y abre Instagram para ver todas.</p>
 </section>}
