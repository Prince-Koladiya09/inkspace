export async function getServerSideProps({res}) {
  const origin = process.env.POST_SERVICE_URL || 'http://localhost:3002';
  const site = new URL(process.env.SITE_URL || 'http://localhost:3000').origin;
  const links = new Set([site + '/']);
  for (let page=1;page<=1000;page++) {
    const result = await fetch(origin+'/api/posts?limit=50&page='+page, {signal:AbortSignal.timeout(5000)});
    if (!result.ok) throw Error('Unable to fetch sitemap');
    const {data} = await result.json();
    for (const post of data.posts) links.add(site+'/post/'+encodeURIComponent(post.slug));
    if (page>=data.pagination.totalPages) break;
  }
  res.setHeader('Content-Type','application/xml');
  res.setHeader('Cache-Control','public, max-age=600');
  res.end('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    [...links].slice(0,50000).map(link=>'<url><loc>'+link+'</loc></url>').join('')+'</urlset>');
  return {props:{}};
}
export default function Sitemap() { return null; }
