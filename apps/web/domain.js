// Synthetic-only domain logic. All amounts are integer cents; no provider calls.
export function parseBRL(value) {
  const normalized = String(value).trim();
  if (!/^\d{1,7}(?:,\d{1,2})?$/.test(normalized)) throw new Error('Digite um valor válido, por exemplo 50,00.');
  const [whole, fraction = ''] = normalized.split(',');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export const formatBRL = cents => new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(cents / 100);
export function createDemoDonation(value) {
  const cents = parseBRL(value);
  if (cents < 100 || cents > 500000) throw new Error('Escolha um valor entre R$ 1,00 e R$ 5.000,00.');
  return Object.freeze({ mode:'synthetic', amountCents:cents, currency:'BRL', state:'simulated', settlement:'none' });
}
export function createDemoCampaign(value, type) {
  const cents = parseBRL(value);
  if(cents < 10000 || cents > 10000000) throw new Error('Escolha uma meta de R$ 100 a R$ 100.000.');
  if(!['Associação / ONG','Igreja','Projeto comunitário'].includes(type)) throw new Error('Tipo inválido.');
  return Object.freeze({ mode:'synthetic', type, goalCents:cents, state:'preview' });
}