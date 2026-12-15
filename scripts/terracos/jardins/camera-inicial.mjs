import { vistas } from './vistas.mjs';
const cams = Object.fromEntries(Object.entries(vistas).filter(([,v])=>v[3]).map(([k,v])=>[k,v[3]]));
export const hook = `<script>
(() => {
  const cams = ${JSON.stringify(cams)};
  const view = new URLSearchParams(location.search).get('vista');
  if (!Object.hasOwn(cams, view)) return;
  let frames = 0;
  function show(){
    if (window.__goto && !document.getElementById('boot') && window.__stats?.tiles === 13)
      window.__goto(0,0,...cams[view]);
    else if (++frames < 600) requestAnimationFrame(show);
  }
  requestAnimationFrame(show);
})();
</script>`;
