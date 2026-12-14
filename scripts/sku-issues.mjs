// Opens one GitHub issue per votable Workshop SKU, so players can vote with a thumbs-up.
// Dry run by default; pass --create to make the missing issues. Needs the gh CLI signed in.
import {execFileSync} from 'node:child_process'
import {ranked} from '../src/workshop.js'
import {REPO, voteGoal} from '../src/community.js'

const gh = (...args) => execFileSync('gh', args, {encoding: 'utf8'})
const create = process.argv.includes('--create')
const existing = new Set(JSON.parse(gh('issue', 'list', '-R', REPO, '--label', 'sku', '--state', 'all', '--limit', '500', '--json', 'title'))
  .map(i => i.title.match(/AT-[A-Z]{2}-\d{3}/)?.[0]).filter(Boolean))

if (create) for (const [name, color, description] of [['sku', 'f2a81d', 'A Workshop item players can vote on'], ['suggestion', '245d7a', 'A player idea for the Workshop']]) {
  try { gh('label', 'create', name, '-R', REPO, '--color', color, '--description', description) } catch { /* label exists */ }
}
for (const item of ranked()) {
  if (existing.has(item.sku)) continue
  const title = item.sku + ' · ' + item.label
  const body = [
    `**${item.label}** · ${item.department} · ${item.status}`,
    '',
    voteGoal(item.sku)
      ? `This one is already built into the game and locked. At ${voteGoal(item.sku).votes} 👍 it switches on for every player automatically: ${voteGoal(item.sku).detail}`
      : 'Want this in Anytown? Give this issue a 👍. The Most Wanted board in the Workshop (Bell Road and Mill Road) shows the top votes, and the leaders get built next.',
    '',
    'Comments with ideas, photos of the real thing or details about how it works where you live are welcome.',
  ].join('\n')
  if (!create) { console.log('would create:', title); continue }
  console.log(gh('issue', 'create', '-R', REPO, '--title', title, '--label', 'sku', '--body', body).trim())
}
