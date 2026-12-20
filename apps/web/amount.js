export function parseAmount(value,min=1000,max=500000){
  const s=String(value).trim();
  if(!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(s))throw new Error('Informe um valor válido, por exemplo 50,00.');
  const [whole,frac='']=s.replace('.',',').split(',');
  const n=Number(whole)*100+Number(frac.padEnd(2,'0'));
  if(!Number.isSafeInteger(n)||n<min||n>max)throw new Error('Valor demonstrativo entre R$ 10 e R$ 5.000.');
  return n;
}
