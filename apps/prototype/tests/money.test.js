import {test} from 'node:test';import assert from 'node:assert/strict';import {parseCents,estimate} from '../src/money.js';
test('uses integer cents',()=>{assert.equal(parseCents('5,00'),500);assert.equal(parseCents('1.2'),120);assert.equal(parseCents('0,01'),1)});
test('rejects unsafe and malformed inputs',()=>{for(const v of ['-5','NaN','1e4','1,234','0','999999999999','1.000,01'])assert.equal(parseCents(v),null)});
test('demo quote has exactly 109 cents fee and 391 cents net at 5 BRL',()=>{assert.deepEqual(estimate('5,00'),{valid:true,amount:500,fee:109,net:391,reverse:false})});
test('minimum and invalid quote',()=>{assert.equal(estimate('1,99').valid,false);assert.equal(estimate('1000').valid,true);assert.equal(estimate('5',true).reverse,true)});
