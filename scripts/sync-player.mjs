import { pathToFileURL } from 'node:url'

export function normalizeTag(input = '') {
  const clean = input.trim().toUpperCase().replace(/^#/, '').replaceAll('O', '0')
  if (!/^[0289PYLQGRJCUV]{3,15}$/.test(clean)) throw new Error('Ungültiger Spielertag.')
  return '#' + clean
}

export async function getPlayer(input) {
  const tag = normalizeTag(input)
  const token = process.env.COC_API_TOKEN?.trim()
  if (!token) throw new Error('COC_API_TOKEN fehlt.')
  const response = await fetch('https://api.clashofclans.com/v1/players/' + encodeURIComponent(tag), {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error', signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) {
    throw Object.assign(new Error('CoC-API meldet HTTP ' + response.status + '.'), {status: response.status})
  }
  const player = await response.json()
  if (player.tag !== tag) throw new Error('Unerwartete API-Antwort.')
  return player
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw new Error('Aufruf mit node scripts/sync-player.mjs "#SPIELERTAG"')
    const player = await getPlayer(process.argv[2])
    process.stdout.write(JSON.stringify(player, null, 2) + '\n')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
