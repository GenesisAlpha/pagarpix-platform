import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBRL,createDemoDonation,createDemoCampaign } from './domain.js';
test('exact integer cents',()=>{assert.equal(parseBRL('50,01'),5001); assert.equal(parseBRL('25'),2500); assert.equal(parseBRL('0,1'),10)});
test('malformed and out-of-range amounts fail closed',()=>{for(const v of ['1e3','-10','1.00','NaN','0','5000,01','0,99','2,123']) assert.throws(()=>createDemoDonation(v));});
test('donation cannot represent payment',()=>{assert.deepEqual(createDemoDonation('50'),{mode:'synthetic',amountCents:5000,currency:'BRL',state:'simulated',settlement:'none'});});
test('campaign preview is not onboarding',()=>{assert.equal(createDemoCampaign('5000,00','Igreja').state,'preview');assert.throws(()=>createDemoCampaign('99','Igreja'));assert.throws(()=>createDemoCampaign('5000','unknown'));});
