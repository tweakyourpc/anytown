// Players shape the game on GitHub: a thumbs-up on a SKU's issue is a vote, and stars on the repo unlock community goals.
import {politeFetch} from './polite.js'

export const REPO = 'tweakyourpc/anytown'
export const repoLink = 'https://github.com/' + REPO
export const suggestLink = repoLink + '/issues/new?template=suggest-a-product.yml'

// Everything here is already built into the game and ships locked. The counts on GitHub decide when it switches on.
// Stars are the whole game's popularity, so they open the Silver, Gold and Platinum tiers for every player.
export const TIERS = [
  {tier: 'Silver', stars: 10, key: 'silver-marigold', name: 'Silver Marigold', color: '#c3c7cb', detail: 'A silver roadster on the Workshop showroom floor, yours to drive out the front door.'},
  {tier: 'Gold', stars: 25, key: 'gold-marigold', name: 'Gold Marigold', color: '#e3b23c', detail: 'The gold roadster in the spotlight at the Workshop entrance.'},
  {tier: 'Platinum', stars: 50, key: 'platinum-marigold', name: 'Platinum Marigold', color: '#e9e6df', detail: 'The platinum roadster, the rarest car in Anytown.'},
]
// Thumbs-up are per item, so they switch on the one thing players voted for.
export const VOTE_GOALS = [
  {sku: 'AT-RS-001', votes: 10, key: 'sculta-stop', name: 'Sculta stop signs', detail: 'Solid 3D stop signs replace the painted ones at every corner in town.'},
]
const KEY = 'anytown-community', FRESH = 15 * 60e3
const store = typeof localStorage === 'undefined' ? null : localStorage
export const community = {stars: 0, votes: {}, at: 0}
try { Object.assign(community, JSON.parse(store?.getItem(KEY)) || {}) } catch { /* no saved counts yet */ }

export const votesFor = sku => community.votes[sku]?.votes || 0
export const goal = key => TIERS.find(g => g.key === key) || VOTE_GOALS.find(g => g.key === key)
export const voteGoal = sku => VOTE_GOALS.find(g => g.sku === sku)
export const unlocked = key => {
  const g = goal(key)
  if (!g || community.preview) return true
  return g.stars ? community.stars >= g.stars : votesFor(g.sku) >= g.votes
}
export const unlockedKeys = () => [...TIERS, ...VOTE_GOALS].filter(g => unlocked(g.key)).map(g => g.key).join()
export const issueLink = sku => community.votes[sku]?.url || repoLink + '/issues?q=' + encodeURIComponent(sku)

// GitHub allows 60 anonymous API calls an hour per player; two calls every 15 minutes stays far below that.
export async function refreshCommunity(force = false) {
  if (!force && Date.now() - community.at < FRESH) return false
  const api = 'https://api.github.com/repos/' + REPO, headers = {Accept: 'application/vnd.github+json'}
  try {
    const [repo, issues] = await Promise.all([politeFetch(api, {headers}), politeFetch(api + '/issues?labels=sku&state=all&per_page=100', {headers})])
    if (!repo.ok || !issues.ok) return false
    const votes = {}
    for (const i of await issues.json()) {
      const sku = i.title.match(/AT-[A-Z]{2}-\d{3}/)?.[0]
      if (sku) votes[sku] = {votes: i.reactions?.['+1'] || 0, url: i.html_url}
    }
    Object.assign(community, {stars: (await repo.json()).stargazers_count || 0, votes, at: Date.now()})
    store?.setItem(KEY, JSON.stringify({stars: community.stars, votes, at: community.at}))
    return true
  } catch {
    return false
  }
}
