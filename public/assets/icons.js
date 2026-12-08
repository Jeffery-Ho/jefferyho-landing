(function () {
const j="0 0 16 16",B={square:1.0833333333333333},k=t=>+t.toFixed(3),T="var(--kd-b,color-mix(in srgb,currentColor 40%,#fff))";function H(t,{colors:r}={}){const a=B[t.key]||1,u="__K__",n=!!r,c=n?t.layers.filter(e=>!/^[ca]\d+$/.test(String(e.n))):t.layers,i=e=>r?e.tone==="b"?r.b:r.a:e.tone==="b"?null:e.part==="badge"?"var(--ki-b, currentColor)":"currentColor",$=[],l=(e,s,p=0,g=!1)=>{const b=s===null?` style="${e.sw?"stroke":"fill"}:${T}"`:"",d=s??"#000";return e.sw?`<path d="${e.d}" fill="none" stroke="${d}"${b} stroke-width="${k((e.sw+p)/a)}" stroke-linecap="round" stroke-linejoin="round"${g?' pathLength="1"':""}/>`:p?`<path d="${e.d}" fill="${d}" stroke="${d}" stroke-width="${k(p/a)}" stroke-linejoin="round"/>`:`<path d="${e.d}" fill="${d}"${b}/>`},o='maskUnits="userSpaceOnUse" x="-2" y="-2" width="20" height="20"><rect x="-2" y="-2" width="20" height="20" fill="#fff"/>',h=[],m=e=>{const s=t.moves?.[e];if(n||!s?.rest)return"";const p=A(s);let g=` transform="${M(s,p)}"`;return s.rest.a!==void 0&&(g+=` opacity="${w(p.a)}"`),s.rest.w!==void 0&&(g+=` stroke-dasharray="${w(p.w)} 2" stroke-opacity="${p.w<.01?0:1}"`),g},y=(e,s,p)=>`<g data-l="${e.n??s}"${m(e.n??s)}>${p}</g>`;c.forEach((e,s)=>{const p=e.part??`#${s}`;if(e.gap){$.push(`<mask id="${u}-g${s}" ${o}${y(e,s,l(e,"#000",e.gap*2,!0))}</mask>`);for(const d of h)d.part!==p&&(d.svg=`<g mask="url(#${u}-g${s})">${d.svg}</g>`)}e.clip&&$.push(`<clipPath id="${u}-c${s}" clipPathUnits="userSpaceOnUse"><path d="${e.clip}"/></clipPath>`),e.cut?.length&&$.push(`<mask id="${u}-x${s}" ${o}${e.cut.map(d=>l(d,"#000")).join("")}</mask>`);const g=d=>(e.clip&&(d=`<g clip-path="url(#${u}-c${s})">${d}</g>`),e.cut?.length?`<g mask="url(#${u}-x${s})">${d}</g>`:d);let b=l(e,i(e),0,!0);if(r?.light!==void 0&&e.tone==="b"){b=b.replace("<path ",`<path opacity="${r.light}" `),h.length&&$.push(`<mask id="${u}-o${s}" ${o}${g(l(e,"#000"))}</mask>`);for(const d of h)d.svg=`<g mask="url(#${u}-o${s})">${d.svg}</g>`}h.push({part:p,svg:y(e,s,g(b))})});let f=`<g data-l="all"${m("all")}>${h.map(e=>e.svg).join("")}</g>`;return a!==1&&(f=`<g transform="translate(8 8) scale(${k(a)}) translate(-8 -8)">${f}</g>`),($.length?`<defs>${$.join("")}</defs>`:"")+f}const N=(t,r,a,u,n)=>({name:t,markup:r,viewBox:j,style:"duotone",moves:a,...u?{ms:u}:{},...n?{tone:n}:{},tap:!1}),F=480,C=110,P=360;function E(t,r,a,u){const n=3*t,c=3*(a-t)-n,i=1-n-c,$=3*r,l=3*(u-r)-$,o=1-$-l,h=f=>((i*f+c)*f+n)*f,m=f=>((o*f+l)*f+$)*f,y=f=>(3*i*f+2*c)*f+n;return f=>{if(f<=0)return 0;if(f>=1)return 1;let e=f;for(let s=0;s<8;s++){const p=h(e)-f;if(Math.abs(p)<1e-5)break;const g=y(e);if(Math.abs(g)<1e-6)break;e-=p/g}return m(e)}}const q=E(.34,1.56,.64,1),I=E(.33,1,.68,1),x={x:0,y:0,r:0,s:1,sx:1,sy:1,a:1,w:1},D=Object.keys(x),K=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,A=t=>({...x,...t.rest||{}});function L(t,r,a,u){const n=[t,...Array.isArray(r)?r:[r]],c=n.length-1;if(c===1)return t+(n[1]-t)*u(a);const i=Math.min(c-1e-9,Math.max(0,a*c)),$=y=>Math.sign(n[y+1]-n[y]);let l=Math.floor(i),o=l+1;const h=$(l);if(h){for(;l>0&&$(l-1)===h;)l--;for(;o<c&&$(o)===h;)o++}const m=(i-l)/(o-l);return n[l]+(n[o]-n[l])*(o===c?u(m):K(m))}const R=t=>Math.max(1,...D.filter(r=>Array.isArray(t[r])).map(r=>t[r].length)),z=t=>t.ms??F+C*(Math.max(1,...Object.values(t.moves||{}).map(R))-1);function v(t,r,a,u){const n=A(t),c={};for(const i of D)(i in t||t.rest&&i in t.rest)&&(c[i]=L((a||n)[i]??n[i],u&&i in t?t[i]:n[i],r,u?q:I));return c}const w=t=>k(Math.min(1,Math.max(0,t)));function M(t,r){const a=i=>i in r?r[i]:x[i],[u,n]=t.o||[8,8],c=a("s");return`translate(${k(a("x")+u)} ${k(a("y")+n)}) rotate(${k(a("r"))}) scale(${k(c*a("sx"))} ${k(c*a("sy"))}) translate(${-u} ${-n})`}function Q(t,r){const a={};for(const[u,n]of Object.entries(t.moves||{})){const c=v(n,r,null,!0),i={transform:M(n,c)};"a"in c&&(i.opacity=w(c.a)),"w"in c&&(i["stroke-dasharray"]=`${w(c.w)} 2`,i["stroke-opacity"]=c.w<.01?0:1),a[u]=i}return a}let O=null;try{O=matchMedia("(prefers-reduced-motion: reduce)")}catch{}const G=()=>!!(O&&O.matches),S=t=>typeof requestAnimationFrame=="function"?requestAnimationFrame(t):setTimeout(()=>t(Date.now()),16),U=t=>typeof cancelAnimationFrame=="function"?cancelAnimationFrame(t):clearTimeout(t),_=()=>typeof performance<"u"?performance.now():Date.now();function V(t,r){const a=Object.keys(r.moves||{}).map(o=>({p:r.moves[o],list:[...t.querySelectorAll(`[data-l="${o}"]`)],cur:A(r.moves[o])})),u=z(r);let n=!1,c=0,i=!1;const $=o=>{const h=M(o.p,o.cur);for(const m of o.list)m.setAttribute("transform",h),("a"in o.p||o.p.rest?.a!==void 0)&&m.setAttribute("opacity",w(o.cur.a)),"w"in o.p&&(m.setAttribute("stroke-dasharray",`${w(o.cur.w)} 2`),m.setAttribute("stroke-opacity",o.cur.w<.01?0:1))};for(const o of a)o.p.rest&&$(o);const l=o=>{U(c);const h=a.map(e=>({...e.cur}));if(o||G()){a.forEach((e,s)=>{e.cur={...e.cur,...v(e.p,1,h[s],n)},$(e)});return}const m=n?u:P,y=_(),f=e=>{if(i)return;const s=Math.min(1,Math.max(0,((typeof e=="number"?e:_())-y)/m));a.forEach((p,g)=>{p.cur={...p.cur,...v(p.p,s,h[g],n)},$(p)}),s<1&&(c=S(f))};c=S(f)};return{hover(o,h){!!o!==n&&a.length&&(n=!!o,l(h))},state(){},get hovered(){return n},get active(){return!1},svg:t,destroy(){i=!0,U(c)}}}
var animateDuotone = V;
var SPECS = {"home":{"moves":{"1":{"sx":[-0.6,-0.6,1],"o":[6.5,12]}}},"search":{"moves":{"all":{"x":[-0.75,0.75,-0.4,0],"y":[0.75,-0.75,0.4,0]}}},"folder":{"moves":{"0":{"y":[-5.5,-4.5]}}},"file-text":{"moves":{"1":{"sx":[0,1,1,1],"o":[5,5.875]},"2":{"sx":[0,0,1,1],"o":[5,8.5]},"3":{"sx":[0,0,0,1],"o":[5,11.125]}}},"camera":{"moves":{"1":{"s":[0.82,1.1,1],"o":[8,9]},"a0":{"rest":{"a":0},"a":[1,1,0]}}},"toolbox":{"moves":{"0":{"y":[-0.75,-0.75],"r":[-4,-4],"o":[1,8.5]},"1":{"y":[-0.75,-0.75],"r":[-4,-4],"o":[1,8.5]}}},"map":{"moves":{"0":{"sx":[0,1],"o":[5.667,8]},"2":{"sx":[0,1],"o":[10.333,8]}}},"user":{"moves":{"0":{"y":[-1.25,-1]},"1":{"y":[-0.5,-0.4]}}},"pencil":{"moves":{"all":{"r":[-7,5,-3,1,0],"o":[2,14]}}},"share":{"moves":{"1":{"w":[0,1,1]},"2":{"a":[0,0,1],"s":[0.4,0.4,1],"o":[11,4.15]}}},"globe":{"moves":{"1":{"sx":[-1,1]}}},"external-link":{"moves":{"1":{"w":[0,1,1]},"2":{"a":[0,0,1],"s":[0.4,0.4,1],"o":[12.75,3.25]}}},"copy":{"moves":{"0":{"x":[0.75,0.75],"y":[-0.75,-0.75]},"1":{"x":[-1,-0.9],"y":[0.75,0.75]}}},"circle-check":{"moves":{"1":{"w":[0,1]}}},"rotate-cw":{"moves":{"0":{"w":[0,1,1]},"1":{"a":[0,0,1],"s":[0.4,0.4,1],"o":[12.243,3.757]}}},"circle-chevron-right":{"moves":{"1":{"x":[1,0]}}},"circle-x":{"moves":{"1":{"w":[0,1,1]},"2":{"w":[0,0,1]}}},"menu":{"moves":{"0":{"w":[0,1,1,1]},"1":{"w":[0,0,1,1]},"2":{"w":[0,0,0,1]}}},"sidebar":{"moves":{"1":{"x":[-3,0,0]}}},"monitor":{"moves":{"a0":{"rest":{"a":0},"a":1,"sy":[0.05,1.08,1],"o":[8,6.25]}}},"sun":{"moves":{"1":{"s":[0.75,1],"r":[0,45]},"2":{"s":[0.75,1],"r":[0,45]}}},"moon":{"moves":{"all":{"y":[0.75,-0.5,0],"a":[0.3,1,1]}}}};
var TRIGGERS = "a, button, summary, .side-search";
var ctrls = new WeakMap();

function getCtrl(svg) {
  var c = ctrls.get(svg);
  if (c) return c;
  var match = /kubai-icon-([a-z0-9-]+)/.exec(svg.getAttribute("class") || "");
  var spec = match && SPECS[match[1]];
  if (!spec) return null;
  c = animateDuotone(svg, spec);
  ctrls.set(svg, c);
  return c;
}

function setHover(el, on) {
  if (!el) return;
  var list = el.querySelectorAll("svg.kubai-duotone");
  for (var i = 0; i < list.length; i++) {
    var svg = list[i];
    if (on && !svg.getClientRects().length) continue;
    var c = getCtrl(svg);
    if (c) c.hover(on);
  }
}

var hovered = null;
document.addEventListener("pointerover", function (e) {
  if (e.pointerType && e.pointerType !== "mouse") return;
  var next = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (next === hovered) return;
  if (hovered) setHover(hovered, false);
  hovered = next;
  if (hovered) setHover(hovered, true);
}, { passive: true });

document.addEventListener("pointerout", function (e) {
  if (!hovered || (e.pointerType && e.pointerType !== "mouse")) return;
  var rel = e.relatedTarget;
  var next = rel && rel.closest ? rel.closest(TRIGGERS) : null;
  if (next === hovered) return;
  setHover(hovered, false);
  hovered = next;
  if (hovered) setHover(hovered, true);
}, { passive: true });

document.addEventListener("focusin", function (e) {
  var el = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (!el) return;
  var visible = true;
  try { visible = el.matches(":focus-visible"); } catch (err) {}
  if (visible) setHover(el, true);
});

document.addEventListener("focusout", function (e) {
  var el = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (el && el !== hovered) setHover(el, false);
});

document.addEventListener("click", function (e) {
  var btn = e.target && e.target.closest ? e.target.closest("[data-theme-toggle]") : null;
  if (!btn) return;
  requestAnimationFrame(function () {
    var list = btn.querySelectorAll("svg.kubai-duotone");
    for (var i = 0; i < list.length; i++) {
      var svg = list[i];
      if (!svg.getClientRects().length) continue;
      var c = getCtrl(svg);
      if (c) {
        c.hover(true);
        setTimeout(function () {
          if (!hovered || !hovered.contains(svg)) c.hover(false);
        }, 520);
      }
    }
  });
});
})();
