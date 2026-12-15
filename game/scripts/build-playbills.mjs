// Original programmes, house marks and concession lettering in the game.
import {printSheet} from './print-sheets.mjs';

const dark='#151d2c',bone='#fff0c6',red='#eb4230',aqua='#5eb7b3',yellow='#f7ba3e',wine='#6e2132';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
const title=(s,y,h,c=bone,x=150,style='')=>'<text x="'+x+'" y="'+y+'" font-size="'+h+'" fill="'+c+'" '+style+'>'+s+'</text>';
const serif='font-family="Liberation Serif"';
const repeat=(n,op)=>Array.from({length:n},(_,i)=>op(i)).join('');
const stars=(n,c)=>repeat(n,i=>dot(8+i*53%284,8+i*47%358,1+i%3*.6,c));
const skyline=(y,n,c,lit)=>repeat(n,i=>{
  const h=62+(i*111)%106,w=310/n;
  return rect(w*i-2,y-h,w-1,h,c)+repeat(i%3+1,k=>rect(w*i+4,y-h+7+k*18,w*.37,9,lit));
});
const credits=()=>rect(29,435,242,1,bone)+title('A    B O W E R Y    P I C T U R E',456,13)+title('ON 35 MM      /      NEW YORK CITY',477,12);
const leaves=(c)=>repeat(16,i=>'<g transform="rotate('+(i*22.5)+' 150 224)">'+path('M150 122 Q79 80 150 25 Q221 80 150 122',c)+'</g>');
const keys=repeat(19,i=>rect(i*17-1,177,16,95,bone)+(i%7===2||i%7===6?'':rect(i*17+10,177,8,62,dark)));
const playbill=(c,show,second,art,letters=bone,accent=yellow)=>rect(0,0,300,500,c)+art+
  rect(0,0,300,49,accent)+title('O N    S T A G E',35,23,dark)+title(show,374,49,letters,150,serif)+title(second,411,21,letters)+
  title('M A N H A T T A N',464,17,letters);
const films=[
  rect(0,0,300,500,'#9f3334')+dot(206,191,129,yellow)+skyline(329,14,wine,red)+
  path('M0 366 L300 160 V296 L0 390Z',dark)+repeat(10,i=>path('M'+(i*35-8)+' '+(354-21*i)+'l26 -16v34l-26 14Z',bone))+
  title('THE LAST',72,34)+title('LOCAL',143,78)+credits(),
  rect(0,0,300,500,dark)+stars(41,bone)+dot(99,157,86,bone)+skyline(273,11,'#336789',yellow)+
  rect(0,273,309,161,aqua)+repeat(11,i=>rect(i*53%271,285+i*14,86,5,bone))+
  path('M16 270 H298 L260 307 H59Z M72 230 H251 V269 H72Z M110 196 H211 V229 H110Z M152 82h7v116h-7Z',dark)+
  title('THE FERRY',75,48,yellow)+title('EAST OF DAWN',402,30,dark)+credits(),
  rect(0,0,300,500,wine)+path('M0 0 L300 332 V500 H0Z',red)+dot(160,223,132,dark)+dot(165,223,42,bone)+
  dot(165,223,9,dark)+repeat(5,i=>rect(0,288+i*12,300,3,yellow))+
  title('Side B',108,86,bone,150,'font-style="italic"')+title('FROM THE VILLAGE',398,23)+credits(),
  rect(0,0,300,500,dark)+stars(65,yellow)+dot(148,241,143,'#bf6944')+skyline(340,8,wine,yellow)+
  path('M128 402 L128 150 L142 150 L150 52 L158 150 H172 V402Z',dark)+
  path('M0 418 L300 289 V419 H0Z',dark)+title('TWILIGHT',65,44)+title('on the Hudson',406,32,yellow,150,serif)+credits()
];
const theatre=[
  playbill(dark,'NOCTURNE','SOLO PIANO',dot(145,197,126,yellow)+'<g transform="rotate(-32 150 218)">'+keys+'</g>'),
  playbill('#273e3a','IRIS','NEW MUSIC SERIES',leaves('#a6645e')+dot(150,224,73,dark)+dot(150,224,52,yellow)+dot(150,224,24,bone)),
  playbill(wine,'West 4th','THREE NIGHTS ONLY',stars(90,yellow)+dot(142,175,88,bone)+skyline(305,13,dark,red)),
  playbill('#203553','ECHO','IN RECITAL',repeat(17,i=>rect(8+i*17,80+(i*73%122),13,95+i%3*12,i%2?aqua:red))+rect(0,281,300,14,yellow))
];
function board(t,c,sub){
  return rect(0,0,300,96,dark)+rect(6,5,288,86,c)+rect(9,8,282,80,dark)+title(t,57,49,c)+title(sub,79,13);
}
const signs=[
  board('TICKETS',yellow,'B O X    O F F I C E'),
  board('POPCORN',bone,'F R E S H    D A I L Y'),
  board('TONIGHT',yellow,'I N   C O N C E R T'),
  board('SCREEN 1',aqua,'N O W   S H O W I N G')
];
const tokens=[red,'#1d4945',dark,wine].map((c,i)=>rect(0,0,300,300,c)+dot(150,150,126,bone)+dot(150,150,117,c)
  +title(['POP','NY','ONE','ART'][i],178,75,bone,150,serif)+title('•  •  •',223,26));
const n=320,size=4*n;
const sheet='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" font-family="Liberation Sans" text-anchor="middle" font-weight="bold">'+
  [...films,...theatre,...signs,...tokens].map((body,i)=>{
    const h=i<8?500:i<12?96:300;
    return '<svg x="'+(i%4*n)+'" y="'+(Math.floor(i/4)*n)+'" width="'+n+'" height="'+n+'" viewBox="0 0 300 '+h+'" preserveAspectRatio="none" overflow="hidden">'+body+'</svg>';
  }).join('');
printSheet(sheet,size,'playbill');
