import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {generate} from '../scripts/rules.mjs'

const sql=readFileSync(new URL('../rules/world-rules.sql',import.meta.url),'utf8')
test('The game has the latest rules and two builds agree',()=>{
  const checkedIn=readFileSync(new URL('../src/world-rules.js',import.meta.url),'utf8')
  assert.equal(generate(sql),checkedIn)
  assert.equal(generate(sql),checkedIn)
})

test('A rule needs a reason, a known setting, a valid factor and its own id',()=>{
  const insert=(id,setting,factor,reason)=>generate(sql+`
    INSERT INTO rules VALUES ('${id}', 'test', 'amount', '${setting}', ${factor}, '${reason}', 'owner', 'guess', 0);
  `)
  assert.throws(()=>insert('empty','wetland',1,'  '),/reason/)
  assert.throws(()=>insert('typo','wetlands',1,'Test.'),/setting/)
  assert.throws(()=>insert('bad','wetland',-1,'Test.'),/factor/)
  assert.throws(()=>insert('live','wetland',1,'Test.'),/UNIQUE/)
})
