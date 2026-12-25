{
const $=id=>document.getElementById(id);
const menu=$('menu'),burger=$('burger'),volets=[...menu.querySelectorAll('details')];
const fermer=()=>{menu.classList.remove('ouvert');burger.setAttribute('aria-expanded','false');volets.forEach(d=>d.open=false)};
burger.addEventListener('click',()=>{const o=menu.classList.toggle('ouvert');burger.setAttribute('aria-expanded',o)});
volets.forEach(d=>d.addEventListener('toggle',()=>{if(d.open)volets.forEach(x=>{if(x!==d)x.open=false})}));
document.addEventListener('click',e=>{if(!e.target.closest('header')||e.target.closest('#menu a'))fermer()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')fermer()});

if($('quiz')){
// Pré-remplissage du formulaire, sans écraser un texte saisi par le visiteur.
let auto='';
const remplir=(profil,texte)=>{if(profil)$('profil').value=profil;const b=$('besoin');if(!b.value||b.value===auto)b.value=auto=texte};
const NOMS={'Second avis':'Second avis sur devis',Confidentiel:'Confidentiel',Essentiel:'Faire le point',Projet:'Préparer et choisir','Sérénité':'Être suivi jusqu’au bout','360':'Un conseiller toute l’année'};
const demande=o=>'Je souhaite un devis pour « '+NOMS[o]+' ».';
document.querySelectorAll('[data-offre]').forEach(a=>a.addEventListener('click',()=>remplir('',demande(a.dataset.offre))));

// Pré-diagnostic : profil, puis besoin.
const PROFILS=[['Particuliers','Particulier'],['Commerces','Commerçant'],['Entreprises','Entreprise'],['Dirigeants','Dirigeant'],['Personnes exposées','Personne exposée']];
const BESOINS=[
 ['Second avis','Vérifier un devis déjà reçu','Un expert qui ne vend rien analyse votre devis et vous remet une note écrite. À partir de 190 €.'],
 ['Confidentiel','Protéger ma vie privée et mes proches','Domicile, famille, vie privée et déplacements, étudiés ensemble en toute discrétion. À partir de 2 900 €.'],
 ['Essentiel','Comprendre mes risques et mes priorités','Le diagnostic identifie vos risques et classe les actions par priorité. À partir de 390 €.'],
 ['Projet','Préparer un projet ou comparer des devis','Nous formalisons vos besoins et comparons les offres avec vous. À partir de 990 €.'],
 ['Sérénité','Être accompagné pendant la réalisation','Nous coordonnons les prestataires et suivons les engagements jusqu’à la réception. À partir de 1 690 €.'],
 ['360','Avoir un conseiller toute l’année','Un rendez-vous confidentiel chaque mois et une synthèse écrite. À partir de 390 € par mois.'],
 ['','Je ne sais pas encore','Un premier échange gratuit de 30 minutes permet de préciser votre besoin.']];
const quiz=$('quiz');let profil='';
const el=(t,c,x)=>{const n=document.createElement(t);n.className=c;n.textContent=x;return n};
const montrer=(noeuds,focus)=>{quiz.replaceChildren(...noeuds);if(focus){const h=quiz.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true})}};
const choix=(x,f)=>{const b=el('button','opt',x);b.type='button';b.addEventListener('click',f);return b};
const retour=(x,f)=>{const b=el('button','retour',x);b.type='button';b.addEventListener('click',f);return b};
const etape1=focus=>montrer([el('p','pas','Question 1 sur 2'),el('h3','','Quel est votre profil ?'),...PROFILS.map(([v,x])=>choix(x,()=>{profil=v;etape2()}))],focus);
const etape2=()=>montrer([el('p','pas','Question 2 sur 2'),el('h3','','De quoi avez-vous besoin ?'),
 ...BESOINS.filter(b=>(b[0]!=='360'||['Entreprises','Dirigeants'].includes(profil))&&(b[0]!=='Confidentiel'||['Dirigeants','Personnes exposées'].includes(profil))).map(b=>choix(b[1],()=>resultat(b))),retour('Revenir à la question 1',()=>etape1(true))],true);
const resultat=([offre,,texte])=>{
 const r=el('div','row',''),a=el('a','btn',offre?'Demander un devis':'Nous écrire'),c=el('a','btn o','Réserver un échange gratuit');
 a.href='#contact';a.addEventListener('click',()=>remplir(profil,offre?demande(offre):'Je souhaite un premier échange pour préciser mon besoin.'));
 c.href='https://calendly.com/tarikbelatta/30min';c.rel='noopener';offre?r.append(a,c):r.append(c,a);
 montrer([el('p','pas','Notre orientation'),el('h3','',offre?NOMS[offre]:'Un premier échange gratuit'),el('p','',texte),el('p','note','Cette orientation est indicative. Elle ne remplace pas un diagnostic.'),r,retour('Recommencer',()=>etape1(true))],true)};
etape1(false);

// Lien depuis une autre page : /?profil=Commerces&offre=Projet#contact
const q=new URLSearchParams(location.search),op=[...$('profil').options].some(o=>o.value&&o.value===q.get('profil'))?q.get('profil'):'';
const of=NOMS[q.get('offre')]?demande(q.get('offre')):'';
if(op||of)remplir(op,of);
// Anciennes adresses de l'accueil encore présentes dans des liens partagés.
const ANCIENS={'noamis-360':'services',tarifs:'services',offres:'services',expertises:'services',essentiel:'services',projet:'services',serenite:'services',profils:'pour-qui',habitat:'pour-qui',commerce:'pour-qui',business:'pour-qui',executive:'pour-qui',prestige:'pour-qui',documents:'methode',reseau:'methode',engagements:'pourquoi',quiz:'diagnostic'};
const vers=ANCIENS[location.hash.slice(1)];if(vers&&!document.getElementById(location.hash.slice(1)))location.replace('#'+vers);
}

// Checklist de la page Ressources, mémorisée sur l'appareil du visiteur.
if($('cl')){
const cases=[...$('cl').querySelectorAll('input')],cle='noamis_cl';let s={};try{s=JSON.parse(localStorage.getItem(cle)||'{}')}catch{}
const maj=()=>{$('clcount').textContent=cases.filter(c=>c.checked).length+' / '+cases.length+' points préparés';try{localStorage.setItem(cle,JSON.stringify(Object.fromEntries(cases.map(c=>[c.id,c.checked]))))}catch{}};
cases.forEach(c=>{c.checked=!!s[c.id];c.addEventListener('change',maj)});maj();$('clprint').addEventListener('click',()=>print());
}
}
