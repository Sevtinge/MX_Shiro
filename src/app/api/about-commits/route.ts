import { COMMIT_WINDOW_DAYS } from '~/lib/about-commits'
import { getOrSetCache } from '~/lib/cache'

export const dynamic = 'force-dynamic'

const DAY = 86_400_000
const CACHE_SECONDS = 6 * 60 * 60
const PAGE_SIZE = 100
const dayString = (time: number) => new Date(time).toISOString().slice(0, 10)

type Calendar = { startDate: string; days: number[] }
type Snapshot = { calendar: Calendar | null; expiresAt: number }
type SearchPage = {
  total_count: number
  incomplete_results: boolean
  items: { commit: { author: { date: string } } }[]
}

async function readCalendar(
  account: string,
  today: number,
  privateToken?: string,
): Promise<Calendar> {
  const start = today - (COMMIT_WINDOW_DAYS - 1) * DAY
  const days = new Array<number>(COMMIT_WINDOW_DAYS).fill(0)
  const signal = AbortSignal.timeout(30_000)
  const token = privateToken || process.env.GH_TOKEN
  const authorFilter = privateToken
    ? `author:${account}`
    : `author:${account} is:public`

  async function search(first: number, last: number, page: number) {
    const since = dayString(first)
    const until = dayString(last)
    const params = new URLSearchParams({
      q: `${authorFilter} author-date:${since}T00:00:00Z..${until}T23:59:59Z`,
      sort: 'author-date',
      order: 'asc',
      per_page: String(PAGE_SIZE),
      page: String(page),
    })
    const response = await fetch(
      `https://api.github.com/search/commits?${params}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Shiro',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        cache: 'no-store',
        signal,
      },
    )
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`)
    const result: SearchPage = await response.json()
    if (
      result.incomplete_results !== false ||
      !Number.isSafeInteger(result.total_count) ||
      result.total_count < 0 ||
      !Array.isArray(result.items)
    )
      throw new Error('Incomplete GitHub search')
    return result
  }

  async function countRange(first: number, last: number): Promise<void> {
    let page = await search(first, last, 1)
    const count = page.total_count
    if (first === last) {
      days[(first - start) / DAY] = count
      return
    }
    // GitHub makes only the first 1,000 matches of each search pageable.
    if (count > 1000) {
      const middle = first + Math.floor((last - first) / (2 * DAY)) * DAY
      await countRange(first, middle)
      await countRange(middle + DAY, last)
      return
    }
    for (let offset = 0; offset < count; offset += PAGE_SIZE) {
      if (offset) page = await search(first, last, offset / PAGE_SIZE + 1)
      if (
        page.total_count !== count ||
        page.items.length !== Math.min(PAGE_SIZE, count - offset)
      )
        throw new Error('GitHub search changed during pagination')
      for (const { commit } of page.items) {
        const date = Math.floor(Date.parse(commit.author.date) / DAY) * DAY
        if (!Number.isFinite(date) || date < first || date > last) {
          throw new Error('Unexpected commit date')
        }
        days[(date - start) / DAY]++
      }
    }
  }

  await countRange(start, today)
  return { startDate: dayString(start), days }
}

const snapshots = new Map<string, Snapshot>()
const pending = new Map<string, Promise<Snapshot>>()

async function getSnapshot(account: string) {
  const owner = process.env.ABOUT_COMMITS_ACCOUNT?.trim().toLowerCase()
  const privateToken =
    account === owner ? process.env.ABOUT_COMMITS_TOKEN?.trim() : undefined
  const today = Math.floor(Date.now() / DAY) * DAY
  const key = `about-commits:${COMMIT_WINDOW_DAYS}d:${dayString(today)}:${privateToken ? 'authorized' : 'public'}:${account}`
  const cached = snapshots.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached
  const active = pending.get(key)
  if (active) return active

  const refresh = getOrSetCache<Snapshot>(
    key,
    async () => {
      let calendar: Calendar | null = null
      try {
        calendar = await readCalendar(account, today, privateToken)
      } catch (error) {
        console.warn('[about-commits]', account, error)
      }
      return { calendar, expiresAt: Date.now() + CACHE_SECONDS * 1000 }
    },
    CACHE_SECONDS,
  )
  pending.set(key, refresh)
  try {
    const result = await refresh
    for (const [key, entry] of snapshots) {
      if (entry.expiresAt <= Date.now()) snapshots.delete(key)
    }
    snapshots.set(key, result)
    return result
  } finally {
    pending.delete(key)
  }
}

export async function GET(request: Request) {
  const account = new URL(request.url).searchParams
    .get('account')
    ?.trim()
    .toLowerCase()
  const headers = { 'Cache-Control': 'no-store' }
  if (!account || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/.test(account)) {
    return Response.json({ error: 'Invalid account' }, { status: 400, headers })
  }
  const { calendar } = await getSnapshot(account)
  if (!calendar) {
    return Response.json(
      { error: 'GitHub Commits 记录不可用' },
      { status: 503, headers },
    )
  }
  return Response.json(calendar, { headers })
}
