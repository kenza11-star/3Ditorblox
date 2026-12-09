import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenMatches,uuid,revision} from '../lib/http.js';
import {owner,editor,mcpActor,human} from '../lib/db.js';
test('token comparison and validation',()=>{assert.equal(tokenMatches('abc','abc'),true);assert.equal(tokenMatches('abc','abd'),false);assert.throws(()=>uuid('abc'));assert.throws(()=>revision(-1));});
test('MCP cannot publish or restore and viewers cannot mutate',()=>{assert.throws(()=>owner({kind:'mcp',role:'editor'}));assert.throws(()=>editor({kind:'human',role:'viewer'}));assert.doesNotThrow(()=>owner({kind:'human',role:'owner'}));});
test('missing or incorrect MCP token is rejected',()=>{process.env.MCP_AUTH_TOKEN='a'.repeat(64);assert.throws(()=>mcpActor({headers:{}}));assert.throws(()=>mcpActor({headers:{authorization:'Bearer wrong'}}));assert.equal(mcpActor({headers:{authorization:'Bearer '+'a'.repeat(64)}}).role,'editor');delete process.env.MCP_AUTH_TOKEN;});

test('studio requires its own token and rejects MCP token',()=>{
 process.env.STUDIO_AUTH_TOKEN='s'.repeat(64);
 process.env.MCP_AUTH_TOKEN='m'.repeat(64);
 try{
  assert.throws(()=>human({headers:{}}));
  assert.throws(()=>human({headers:{authorization:'Bearer '+'m'.repeat(64)}}));
  assert.throws(()=>mcpActor({headers:{authorization:'Bearer '+'s'.repeat(64)}}));
  const actor=human({headers:{authorization:'Bearer '+'s'.repeat(64)}});
  assert.equal(actor.id,null);assert.doesNotThrow(()=>owner(actor));
  process.env.STUDIO_AUTH_TOKEN=process.env.MCP_AUTH_TOKEN;
  assert.throws(()=>human({headers:{authorization:'Bearer '+'m'.repeat(64)}}));
  assert.throws(()=>mcpActor({headers:{authorization:'Bearer '+'m'.repeat(64)}}));
 }finally{delete process.env.STUDIO_AUTH_TOKEN;delete process.env.MCP_AUTH_TOKEN;}
});
