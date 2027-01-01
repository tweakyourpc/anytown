// Node resolves test/ to this file. Start a fresh run for the individual suites.
import {statSync} from 'node:fs'
import {run} from 'node:test'
import {spec} from 'node:test/reporters'

if(statSync(process.argv[1]).isDirectory()){
  delete process.env.NODE_TEST_CONTEXT
  const suites=run({globPatterns:['test/*.test.js']})
  suites.on('test:fail',()=>{process.exitCode=1})
  for await(const line of suites.compose(spec))process.stdout.write(line)
}
