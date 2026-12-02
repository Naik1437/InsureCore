import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mediaType} from '../evidence-format.mjs';

test('identifies permitted media signatures',()=>{
  assert.equal(mediaType(Buffer.from('%PDF-1.7')),'application/pdf');
  assert.equal(mediaType(Buffer.from('89504e470d0a1a0a','hex')),'image/png');
  assert.equal(mediaType(Buffer.from('ffd8ff','hex')),'image/jpeg');
});
test('rejects HTML and truncated evidence signatures',()=>{
  assert.equal(mediaType(Buffer.from('<html>')),undefined);
  assert.equal(mediaType(Buffer.from('%PDF')),undefined);
  assert.equal(mediaType(Buffer.alloc(0)),undefined);
});
