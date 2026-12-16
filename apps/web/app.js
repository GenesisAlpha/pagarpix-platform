import { createDemoDonation, createDemoCampaign, formatBRL } from './domain.js';
const q = selector => document.querySelector(selector);
const amount = q('#amount');
const choices = [...document.querySelectorAll('[data-amount]')];
choices.forEach(button => {
  button.addEventListener('click', () => {
    amount.value = button.dataset.amount + ',00';
    choices.forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
  });
  button.setAttribute('aria-pressed', String(button.classList.contains('active')));
});
amount.addEventListener('input', () => choices.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed','false'); }));
function result(element, message, error = false) {
  element.textContent = message; element.hidden = false; element.classList.toggle('error', error);
}
q('#donation-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const demo = createDemoDonation(amount.value);
    result(q('#result'), 'Simulação criada: ' + formatBRL(demo.amountCents) + '. Nenhum pagamento foi efetuado. Na operação real, o estado dependerá da confirmação do provedor e da conciliação.');
  } catch(error) { result(q('#result'),error.message,true); }
});
q('#campaign-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const c = createDemoCampaign(q('#goal').value, q('#type').value);
    result(q('#campaign-result'), 'Prévia: ' + c.type + ' · meta ' + formatBRL(c.goalCents) + '. Ativação indisponível: exige validação do beneficiário e do provedor.');
  } catch(error) { result(q('#campaign-result'),error.message,true); }
});