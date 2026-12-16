// Street and building data from the same NYC OTI surveys as the game.
// Bake just the rendezvous blocks so opening the lobby needs no map load.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {RENDEZVOUS} from '../dist/lobby-protocol.js';
import {createRoutePlanner} from '../dist/route-planner.js';

export function lobbyMap(roads,buildings){
  const dx=RENDEZVOUS.x-216,dz=RENDEZVOUS.z-113;
  const visible=([x,z])=>x>dx-185 && z>dz-35 && x<dx+617 && z<dz+261;
  const path=points=>'M'+points.map(([x,z])=>[Math.round(x-dx),Math.round(z-dz)].join(',')).join(' ');
  const blocks=['','',''];
  for(const {footprints,height} of buildings){
    for(const {outer,holes=[]} of footprints)if(outer.some(visible)){
      const level=height>29?2:height>18?1:0;
      blocks[level]+=[outer,...holes].map(p=>path(p)+'Z').join('');
    }
  }
  const streets=roads.filter(r=>r.kind!=='tunnel' && r.points.some(visible));
  const route=name=>streets.filter(r=>r.name===name).map(r=>path(r.points)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-150 0 732 226">
<title>Broadway and Broome Street, SoHo</title>
<rect x="-150" width="732" height="226" fill="#183036"/>
<g stroke="#192f35" stroke-width=".8" fill-rule="evenodd" stroke-linejoin="round">
${blocks.map((d,i)=>'<path fill="'+['#28444a','#314f54','#38585d'][i]+'" d="'+d+'"/>').join('\n')}
</g>
<g fill="none" stroke-linecap="round">
<path stroke="#477078" stroke-width="5" d="${streets.map(r=>path(r.points)).join('')}"/>
<path stroke="#95c2b7" stroke-width="9" d="${route('BROADWAY')}"/>
<path stroke="#95c2b7" stroke-width="7" d="${route('BROOME ST')}"/>
</g>
<g font-family="Arial,sans-serif" font-size="11" font-weight="bold" letter-spacing="1.4" text-anchor="middle" fill="#ecf4e6" stroke="#183036" stroke-width="4" stroke-linejoin="round" paint-order="stroke">
<text transform="translate(238 49) rotate(-58)">BROADWAY</text>
<text transform="translate(136 47) rotate(32)">BROOME ST</text>
<text transform="translate(346 84) rotate(-57)" fill="#c3d9d8">CROSBY ST</text>
<text transform="translate(65 176) rotate(33)" fill="#c3d9d8">GRAND ST</text>
</g>
<g transform="translate(216 113)">
<circle r="24" fill="#ee4b4f" fill-opacity=".24"/>
<circle r="17" fill="#162731" stroke="#fff0dc" stroke-width="2.5"/>
<circle r="11" fill="#ff685d"/>
<circle r="4" fill="#fff0dc"/>
</g>
</svg>\n`;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const load=name=>JSON.parse(readFileSync(new URL('../dist/'+name+'.json',import.meta.url)));
  const roads=createRoutePlanner(load('navigation-roads')).roads;
  writeFileSync(new URL('../dist/assets/broome-map.svg',import.meta.url),lobbyMap(roads,load('survey').buildings));
}
