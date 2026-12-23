import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getBrandTokens,resolveBrandKey} from './shared/tokens.mjs';
import {createActionFlowController,createWalletSelectorController,createConversionController,parseAtomicAmount,formatAtomicAmount} from './shared/headless-controllers.mjs';
import {createVisualEngineRegistry} from './shared/visual-adapters.mjs';
import {validateLiquidAddress,createMultichainNetworkRegistry,WalletWatchOnlyPsetClient,ConciergeClient} from './shared/sdk.mjs';
import {evaluateFinancialGate,buildStrictCspHeader,validateCspAgainstThirdPartyBeacons} from './shared/bff-guard.mjs';
import {createDemoOrgContext} from './shared/app-shell.mjs';

test('AC-EXEC-001 shared tokens preserve distinct brand identities',()=>{
  assert.equal(resolveBrandKey('wallet'),'atlaswallet');
  assert.equal(resolveBrandKey('depix'),'depix');
  assert.equal(resolveBrandKey('pagar'),'pagarpix');
  assert.equal(getBrandTokens('pagarpix').themeMode,'light-enterprise');
  assert.notEqual(getBrandTokens('atlaswallet').palette.bg,getBrandTokens('depix').palette.bg);
  assert.notEqual(getBrandTokens('depix').palette.accent,getBrandTokens('pagarpix').palette.accent);
});

test('AC-EXEC-001 headless controllers enforce BigInt precision and reject floats',()=>{
  assert.equal(parseAtomicAmount('125,50','BRL'),12550n);
  assert.equal(formatAtomicAmount(12550n,'BRL'),'R$ 125,50');
  assert.throws(()=>parseAtomicAmount(12.5,'BRL'),TypeError);
  const flow=createActionFlowController({initialAction:'receber',financialEnabled:false});
  assert.equal(flow.selectAction('cobrar').canSubmitReal,false);
  assert.equal(flow.handleKeyDown('ArrowRight').activeAction,'enviar');
  const conv=createConversionController({feeBps:200,fixedFeeCents:99n});
  conv.setAmount('100,00');
  assert.equal(conv.getState().feeCents,299n);
  assert.equal(conv.getState().netCents,9701n);
  assert.equal(conv.swapDirection().direction,'depix_to_pix');
});

test('AC-EXEC-001 creative visual engine adapter falls back safely to RC3 baseline',()=>{
  const reg=createVisualEngineRegistry();
  assert.equal(reg.resolveSlot({slot:'hero',preferredAdapter:'atlas-si-studio',prefersReducedMotion:true}).activeAdapter,'atlas-rc3-baseline');
  assert.equal(reg.resolveSlot({slot:'cardFx',preferredAdapter:'react-bits',saveData:true}).activeAdapter,'atlas-rc3-baseline');
  assert.equal(reg.resolveSlot({slot:'hero',preferredAdapter:'unknown-fx'}).activeAdapter,'atlas-rc3-baseline');
  assert.equal(reg.resolveSlot({slot:'cardFx',preferredAdapter:'solid-bits',lowEndGpu:true}).activeAdapter,'atlas-rc3-baseline');
  assert.equal(reg.resolveSlot({slot:'cardFx',preferredAdapter:'react-bits'}).neverObscureCriticalFinanceUI,true);
});

test('AC-EXEC-001 Liquid Blech32 validator fixes legacy ^ql bug and blocks secrets',()=>{
  const validLq1='lq1qq'+('q'.repeat(76));
  const validTlq1='tlq1qq'+('q'.repeat(76));
  assert.equal(validateLiquidAddress(validLq1,'liquid-mainnet'),true);
  assert.equal(validateLiquidAddress(validTlq1,'liquid-mainnet'),false);
  assert.equal(validateLiquidAddress(validTlq1,'liquid-testnet'),true);
  assert.equal(validateLiquidAddress('ql1invalid000000000000000000000000000000','liquid-mainnet'),false);
  assert.equal(validateLiquidAddress('xprv9s21ZrQH143Kseedmnemonic0000000000000000','liquid-mainnet'),false);
  const wCtrl=createWalletSelectorController({addressValidator:a=>validateLiquidAddress(a,'liquid-mainnet')});
  assert.equal(wCtrl.setExternalAddress('ql_bad').addressValid,false);
  assert.equal(wCtrl.setExternalAddress(validLq1).addressValid,true);
  const sdk=new WalletWatchOnlyPsetClient({authenticatedTenantId:'org-a'});
  assert.throws(()=>sdk.buildUnsignedPsetIntent({tenantId:'org-b',destination:validLq1,assetCode:'DEPIX',amountDecimal:'10,00'}),/cross_tenant_access_forbidden/);
});

test('AC-EXEC-001 multichain registry enables Liquid only in MVP 1',()=>{
  const reg=createMultichainNetworkRegistry();
  assert.deepEqual(reg.listEnabled().map(n=>n.code),['liquid']);
  assert.equal(reg.isEnabled('bitcoin'),false);
  assert.equal(reg.isEnabled('lightning'),false);
  assert.equal(reg.isEnabled('ethereum'),false);
  assert.equal(reg.isEnabled('solana'),false);
});

test('AC-EXEC-001 financial gate fails closed even when tenant is allowlisted',()=>{
  const blocked=evaluateFinancialGate({globalFinancialEnabled:false,allowlistedTenants:['org-a'],tenantId:'org-a',authenticated:true,accessGranted:true});
  assert.equal(blocked.allowed,false);
  assert.equal(blocked.reason,'global_financial_disabled');
  assert.equal(createDemoOrgContext({brand:'pagar',segment:'BUSINESS',role:'admin'}).financialEnabled,false);
  const concierge=new ConciergeClient({authenticatedTenantId:'org-a'});
  assert.equal(concierge.sanitizeQuery('minha seed phrase').blocked,true);
});

test('AC-EXEC-001 CSP, VR-01 semantic h1, safe-area and maskable PWA checks',async()=>{
  const csp=buildStrictCspHeader();
  assert.equal(validateCspAgainstThirdPartyBeacons(csp).valid,true);
  assert.equal(validateCspAgainstThirdPartyBeacons("script-src 'self' https://static.cloudflareinsights.com").valid,false);
  const vc=JSON.parse(await readFile('vercel.json','utf8'));
  const vcCsp=vc.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value;
  assert.equal(validateCspAgainstThirdPartyBeacons(vcCsp).valid,true);
  const appHtml=await readFile('app.html','utf8');
  assert.match(appHtml,/<h1[\s>]/);
  assert.match(appHtml,/viewport-fit=cover/);
  assert.match(appHtml,/apple-mobile-web-app-status-bar-style/);
  const manifest=JSON.parse(await readFile('manifest.webmanifest','utf8'));
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
});
test('AC-EXEC-001 canonical shared/manifest.json SHA-256 anti-drift check',async()=>{
  const {createHash}=await import('node:crypto');
  const manifest=JSON.parse(await readFile('shared/manifest.json','utf8'));
  assert.equal(manifest.version,'1.1.0');
  assert.equal(manifest.canonicalRef,'AtlasGlobal-Tech/atlascore-docs@contracts/v1/shared-modules-manifest.v1.1.0.json');
  const entries=Object.entries(manifest.modules);
  assert.equal(entries.length,6);
  for(const [filename,meta] of entries){
    const buf=await readFile('shared/'+filename);
    const actual=createHash('sha256').update(buf).digest('hex');
    assert.equal(actual,meta.sha256,`shared/${filename} drifted from canonical v1.1.0 manifest!`);
  }
  const engineFile=await readFile('lib/engine.mjs','utf8');
  assert.match(engineFile,/MVP1A_PROVIDER_FIRST/);
  assert.match(engineFile,/mvp1b_native_wallet/);
});
