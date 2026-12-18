export function parseCents(raw){
 const x=String(raw??'').trim().replace(/\s/g,'');
 if(!/^\d{1,7}([,.]\d{1,2})?$/.test(x))return null;
 const [whole,dec='']=x.replace(',','.').split('.');
 const cents=Number(whole)*100+Number(dec.padEnd(2,'0'));
 return Number.isSafeInteger(cents)&&cents>0?cents:null;
}
export function formatMoney(cents){return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100)}
export function estimate(raw,reverse=false){
 const amount=parseCents(raw);
 if(!amount||amount<200)return {valid:false,error:'Informe um valor válido a partir de R$ 2,00 (demo).'};
 const fee=Math.ceil(amount*2/100)+99;
 if(fee>=amount)return {valid:false,error:'O valor deve ser superior à taxa ilustrativa.'};
 return {valid:true,amount,fee,net:amount-fee,reverse};
}
