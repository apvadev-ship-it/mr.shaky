// Read-only Instagram feed. Credentials stay in Cloudflare Worker secrets.
export async function GET(){
  const token=process.env.INSTAGRAM_ACCESS_TOKEN;
  const userId=process.env.INSTAGRAM_USER_ID;
  if(!token||!userId)return Response.json({error:'instagram_not_connected'},{status:503});
  if(!/^\d+$/.test(userId))return Response.json({error:'instagram_configuration_error'},{status:503});
  try{
    const url=new URL(`https://graph.instagram.com/${userId}/media`);
    url.searchParams.set('fields','id,caption,media_type,media_url,thumbnail_url,permalink');
    url.searchParams.set('limit','8');
    const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return Response.json({error:'instagram_unavailable'},{status:502});
    const body=await response.json() as {data?:{id:string;caption?:string;media_type:string;media_url?:string;thumbnail_url?:string;permalink?:string}[]};
    if(!Array.isArray(body.data))return Response.json({error:'instagram_unavailable'},{status:502});
    const posts=body.data.map(p=>({id:p.id,image:p.media_type==='VIDEO'?p.thumbnail_url:p.media_url,caption:p.caption||'Publicación de Mr. Shaky',permalink:p.permalink,kind:p.media_type==='VIDEO'?'reel':'image'})).filter(p=>p.image?.startsWith('https://')&&p.permalink?.startsWith('https://www.instagram.com/'));
    return Response.json({posts},{headers:{'Cache-Control':'public, s-maxage=300, max-age=60'}});
  }catch{return Response.json({error:'instagram_unavailable'},{status:502})}
}
