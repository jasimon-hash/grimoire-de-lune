'use strict';
// Petit générateur de PDF : texte sélectionnable, images JPEG, aucune bibliothèque externe.
const PDF_W=595.28,PDF_H=841.89; // A4
const CP={'€':128,'‚':130,'„':132,'…':133,'ˆ':136,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
class Pdf{
  constructor(){this.pages=[];this.imgs=[];this.m=50;this.ctx=document.createElement('canvas').getContext('2d');this.page()}
  page(){this.pages.push('');this.y=this.m}
  op(s){this.pages[this.pages.length-1]+=s+'\n'}
  static net(s){return [...String(s).normalize('NFC').replace(/[\u202f\u2009]/g,'\u00a0').replace(/→/g,'>')].map(c=>{const n=c.codePointAt(0);return CP[c]||n>31&&n<127||n>159&&n<256?c:n==9?' ':''}).join('')}
  static hex(s){return [...s].map(c=>(CP[c]||c.charCodeAt(0)).toString(16).padStart(2,'0')).join('')}
  larg(s,t,g){this.ctx.font=(g?'bold ':'')+'100px "Times New Roman",Times,serif';return this.ctx.measureText(s).width*t/100}
  lignes(s,t,g,w){const r=[];
    for(const par of String(s).split(/\r?\n/)){let l='';
      for(let mot of Pdf.net(par).split(' ')){
        while(this.larg(mot,t,g)>w){let k=mot.length;while(k>1&&this.larg(mot.slice(0,k),t,g)>w)k--;if(l){r.push(l);l=''}r.push(mot.slice(0,k));mot=mot.slice(k)}
        const e=l?l+' '+mot:mot;if(this.larg(e,t,g)>w){r.push(l);l=mot}else l=e}
      r.push(l)}
    return r}
  texte(s,x,y,t,g,c=[.12,.12,.22]){this.op(`BT /F${g?2:1} ${t} Tf ${c.join(' ')} rg ${x.toFixed(2)} ${(PDF_H-y).toFixed(2)} Td <${Pdf.hex(s)}> Tj ET`)}
  trait(y,c=[.75,.55,.2]){this.op(`${c.join(' ')} RG 1 w ${this.m} ${(PDF_H-y).toFixed(2)} m ${PDF_W-this.m} ${(PDF_H-y).toFixed(2)} l S`)}
  image(cv,x,y,w,h){const b=atob(cv.toDataURL('image/jpeg',.86).split(',')[1]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
    this.imgs.push({u,w:cv.width,h:cv.height});this.op(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(PDF_H-y-h).toFixed(2)} cm /I${this.imgs.length-1} Do Q`)}
  // éléments {h,f(y)} gardés ensemble sur une page dès que leur hauteur le permet
  bloc(els){const tot=els.reduce((a,e)=>a+e.h,0),bas=PDF_H-this.m-14;
    if(this.y+tot>bas&&this.y>this.m&&(tot<=bas-this.m||this.y>PDF_H*.6))this.page();
    for(const e of els){if(this.y+e.h>bas)this.page();e.f(this.y);this.y+=e.h}}
  para(s,o={}){const t=o.t||11.5,x=o.x||this.m,w=o.w||PDF_W-this.m-x,i=t*1.35;return this.lignes(s,t,o.g,w).map((l,k,a)=>({h:i+(k==a.length-1?o.ap||0:0),f:y=>this.texte(l,x,y+t,t,o.g,o.c)}))}
  fin(titre){
    const enc=new TextEncoder(),ch=[],pos=[];let n=0;const w=d=>{const u=typeof d=='string'?enc.encode(d):d;ch.push(u);n+=u.length};
    const NP=this.pages.length,NI=this.imgs.length,I0=6,P0=I0+NI,obj=(i,f)=>{pos[i]=n;w(i+' 0 obj\n');f();w('\nendobj\n')};
    w('%PDF-1.4\n');w(new Uint8Array([37,226,227,207,211,10]));
    obj(1,()=>w('<</Type/Catalog/Pages 2 0 R/Lang(fr)>>'));
    obj(2,()=>w(`<</Type/Pages/Count ${NP}/Kids[${this.pages.map((_,i)=>P0+2*i+' 0 R').join(' ')}]>>`));
    obj(3,()=>w('<</Type/Font/Subtype/Type1/BaseFont/Times-Roman/Encoding/WinAnsiEncoding>>'));
    obj(4,()=>w('<</Type/Font/Subtype/Type1/BaseFont/Times-Bold/Encoding/WinAnsiEncoding>>'));
    obj(5,()=>w(`<</Title<feff${[...Array(titre.length)].map((_,i)=>titre.charCodeAt(i).toString(16).padStart(4,'0')).join('')}>>>`));
    this.imgs.forEach((m,i)=>obj(I0+i,()=>{w(`<</Type/XObject/Subtype/Image/Width ${m.w}/Height ${m.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.u.length}>>stream\n`);w(m.u);w('\nendstream')}));
    this.pages.forEach((p,i)=>{
      const t=`${i+1} / ${NP}`;p+=`BT /F1 9 Tf .45 .45 .55 rg ${(PDF_W/2-this.larg(t,9)/2).toFixed(2)} 28 Td <${Pdf.hex(t)}> Tj ET\n`;
      obj(P0+2*i,()=>w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PDF_W} ${PDF_H}]/Contents ${P0+2*i+1} 0 R/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<${this.imgs.map((_,k)=>`/I${k} ${I0+k} 0 R`).join('')}>>>>>>`));
      obj(P0+2*i+1,()=>w(`<</Length ${p.length}>>stream\n${p}endstream`))});
    const x=n,T=P0+2*NP;w(`xref\n0 ${T}\n0000000000 65535 f \n`);for(let i=1;i<T;i++)w(String(pos[i]).padStart(10,'0')+' 00000 n \n');
    w(`trailer<</Size ${T}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(ch,{type:'application/pdf'})}
}
