import {test} from 'node:test';import assert from 'node:assert/strict';import {createHmac,webcrypto} from 'node:crypto';globalThis.crypto??=webcrypto;import {verifyHmac,onRequest} from '../functions/api/[[path]].js';
test('signature verifies, tampering rejected',async()=>{const s=createHmac('sha256','secret').update('order_12345|pay_12345').digest('hex');assert.equal(await verifyHmac('secret','order_12345|pay_12345',s),true);assert.equal(await verifyHmac('secret','order_12345|pay_99999',s),false);assert.equal(await verifyHmac('secret','x','invalid'),false)});
const run=(path,method='GET',headers={})=>onRequest({request:new Request('https://example.test/api/'+path,{method,headers}),env:{},params:{path:[path]}});
test('checkout default disabled',async()=>{const r=await run('config');assert.equal((await r.json()).payments,false)});
test('cross origin order blocked',async()=>{const r=await run('order','POST',{Origin:'https://evil.test'});assert.equal(r.status,403)});
