import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'
import { fenceLang, isFenceClose, isFenceOpen } from '../src/markdown/fences.ts'
import {
  APPLE_PREVIEW_ORIGIN,
  validateMusic,
  type MusicPlatformId,
  type MusicTrack,
} from '../src/music/music.mjs'
import { uploadImageBuffer } from './media.ts'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36'
const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/
const COMPILATION_RE = /\b(greatest hits|best of|anthology|collection|essential)\b|精选|精選|合集/i
const LIVE_RE = /\b(live|concert|unplugged|karaoke|instrumental)\b|现场|現場|伴奏/i

interface CliOptions {
  urls: string[]
  post: boolean
  noPreview: boolean
  refresh: boolean
  dryRun: boolean
  yes: boolean
  country: string
  title?: string
  artist?: string
  album?: string
  cover?: string
  source?: MusicPlatformId
}

interface ParsedMeta {
  platform: MusicPlatformId
  url: string
  title?: string
  artist?: string
  album?: string
  coverUrl?: string
  apple_id?: number
  preview?: string
  durationSec?: number
  releaseYear?: number
  keywords?: string[]
}

export interface ItunesCandidate {
  trackId: number
  trackName: string
  artistName: string
  collectionName?: string
  artworkUrl100?: string
  previewUrl?: string
  trackViewUrl?: string
  trackTimeMillis?: number
  releaseDate?: string
}

export function buildMusicKey(title: string, buf: Buffer): string {
  const hash = createHash('sha256').update(buf).digest('hex').slice(0, 8)
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return slug ? `music/${slug}-${hash}` : `music/${hash}`
}

export function detectPlatform(rawUrl: string): MusicPlatformId | undefined {
  let u: URL
  try {
    u = new URL(rawUrl)
  } catch {
    return undefined
  }
  const host = u.hostname.toLowerCase()
  if (host === 'open.spotify.com' || host === 'play.spotify.com' || host === 'spotify.link')
    return 'spotify'
  if (
    host === 'music.youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be'
  )
    return 'ytm'
  if (host === 'music.apple.com' || host === 'itunes.apple.com') return 'apple'
  if (
    host === 'music.163.com' ||
    host === 'y.music.163.com' ||
    host === 'm.music.163.com' ||
    host === '163cn.tv'
  )
    return 'netease'
  if (
    host === 'y.qq.com' ||
    host === 'i.y.qq.com' ||
    host === 'i2.y.qq.com' ||
    host === 'c.y.qq.com' ||
    host === 'c6.y.qq.com'
  )
    return 'qq'
  return undefined
}

export function canonicalizeUrl(rawUrl: string, platform: MusicPlatformId): string {
  const u = new URL(rawUrl)
  if (platform === 'spotify') {
    const m = /\/track\/([A-Za-z0-9]+)/.exec(u.pathname)
    return m ? `https://open.spotify.com/track/${m[1]}` : rawUrl
  }
  if (platform === 'ytm') {
    const id =
      u.hostname === 'youtu.be'
        ? u.pathname.replace(/^\//, '').split('/')[0]
        : u.searchParams.get('v')
    return id ? `https://music.youtube.com/watch?v=${id}` : rawUrl
  }
  if (platform === 'netease') {
    const pathId = /\/song\/(\d+)/.exec(u.pathname)?.[1]
    const hashId = /[?&]id=(\d+)/.exec(u.hash)?.[1]
    const id = u.searchParams.get('id') ?? pathId ?? hashId
    return id ? `https://music.163.com/song?id=${id}` : rawUrl
  }
  if (platform === 'qq') {
    const mid =
      /\/songDetail\/([A-Za-z0-9]+)/.exec(u.pathname)?.[1] ?? u.searchParams.get('songmid')
    return mid ? `https://y.qq.com/n/ryqq/songDetail/${mid}` : rawUrl
  }
  return rawUrl
}

function normalizeImageUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  if (raw.startsWith('//')) return `https:${raw}`
  return raw.replace(/^http:\/\//, 'https://')
}

function decodeHtml(s: string): string {
  return s
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
}

export function metaContent(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=(["'])${escaped}\\1[^>]+content=(?:"([^"]*)"|'([^']*)')`,
    'i',
  )
  const re2 = new RegExp(
    `<meta[^>]+content=(?:"([^"]*)"|'([^']*)')[^>]+(?:property|name)=(["'])${escaped}\\3`,
    'i',
  )
  const m1 = re1.exec(html)
  const m2 = m1 ? undefined : re2.exec(html)
  const raw = m1 ? (m1[2] ?? m1[3]) : m2 ? (m2[1] ?? m2[2]) : undefined
  return raw ? decodeHtml(raw.trim()) : undefined
}

function parseIsoDuration(iso: string | undefined): number | undefined {
  if (!iso) return undefined
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim())
  if (!m) return undefined
  const total = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return total > 0 ? total : undefined
}

function parseYear(raw: string | undefined): number | undefined {
  const m = /(\d{4})/.exec(raw ?? '')
  return m ? Number(m[1]) : undefined
}

async function resolveRedirect(rawUrl: string): Promise<string> {
  const res = await fetch(rawUrl, {
    method: 'GET',
    redirect: 'follow',
    headers: { 'User-Agent': DESKTOP_UA },
    signal: AbortSignal.timeout(15_000),
  })
  return res.url || rawUrl
}

async function fetchAppleLookup(id: string, country: string): Promise<ItunesCandidate | undefined> {
  const res = await fetch(
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${encodeURIComponent(country)}`,
    { signal: AbortSignal.timeout(15_000) },
  )
  if (!res.ok) return undefined
  const json = (await res.json()) as { results?: ItunesCandidate[] }
  return json.results?.find((r) => r.trackId)
}

async function fetchPlatformMeta(rawUrl: string, country: string): Promise<ParsedMeta> {
  let finalUrl = rawUrl
  const host = new URL(rawUrl).hostname.toLowerCase()
  if (
    host === '163cn.tv' ||
    host === 'c6.y.qq.com' ||
    host === 'spotify.link' ||
    host === 'i.y.qq.com' ||
    host === 'i2.y.qq.com'
  ) {
    finalUrl = await resolveRedirect(rawUrl)
  }
  const platform = detectPlatform(finalUrl)
  if (!platform) throw new Error(`Unsupported music URL: ${rawUrl}`)
  const url = canonicalizeUrl(finalUrl, platform)

  if (platform === 'apple') {
    const u = new URL(url)
    const c = /^\/([a-z]{2})\//i.exec(u.pathname)?.[1]?.toLowerCase() ?? country
    const id = u.searchParams.get('i') ?? /\/song\/(?:[^/]+\/)?(\d+)/.exec(u.pathname)?.[1]
    if (!id) return { platform, url }
    const item = await fetchAppleLookup(id, c)
    if (!item) return { platform, url }
    return {
      platform,
      url: item.trackViewUrl ?? url,
      title: item.trackName,
      artist: item.artistName,
      album: item.collectionName?.replace(/\s*-\s*(Single|EP)$/i, ''),
      coverUrl: item.artworkUrl100?.replace('100x100bb', '1200x1200bb'),
      apple_id: item.trackId,
      preview:
        item.previewUrl && item.previewUrl.startsWith(APPLE_PREVIEW_ORIGIN)
          ? item.previewUrl
          : undefined,
      durationSec: item.trackTimeMillis ? item.trackTimeMillis / 1000 : undefined,
      releaseYear: parseYear(item.releaseDate),
    }
  }

  if (platform === 'spotify') {
    let title: string | undefined
    let artist: string | undefined
    let coverUrl: string | undefined
    let durationSec: number | undefined
    let releaseYear: number | undefined
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': DESKTOP_UA },
        signal: AbortSignal.timeout(15_000),
      })
      if (res.ok) {
        const html = await res.text()
        title = metaContent(html, 'og:title')
        coverUrl = normalizeImageUrl(metaContent(html, 'og:image'))
        const desc = metaContent(html, 'og:description')
        artist =
          metaContent(html, 'music:musician_description') ??
          (desc ? desc.split(/\s*·\s*/)[0]?.trim() : undefined)
        const dur = Number(metaContent(html, 'music:duration'))
        if (dur > 0) durationSec = dur
        releaseYear = parseYear(metaContent(html, 'music:release_date'))
      }
    } catch {}
    if (!title || !coverUrl) {
      const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
        signal: AbortSignal.timeout(15_000),
      })
      if (res.ok) {
        const data = (await res.json()) as { title?: string; thumbnail_url?: string }
        title = title ?? data.title
        coverUrl = coverUrl ?? normalizeImageUrl(data.thumbnail_url)
      }
    }
    return { platform, url, title, artist, coverUrl, durationSec, releaseYear }
  }

  if (platform === 'ytm') {
    let title: string | undefined
    let artist: string | undefined
    let album: string | undefined
    let coverUrl: string | undefined
    let durationSec: number | undefined
    let releaseYear: number | undefined
    let keywords: string[] | undefined

    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
      { signal: AbortSignal.timeout(15_000) },
    )
    if (oembedRes.ok) {
      const data = (await oembedRes.json()) as {
        title?: string
        author_name?: string
        thumbnail_url?: string
      }
      title = data.title
      artist = data.author_name?.replace(/\s*(?:-\s*Topic|Official|VEVO)$/i, '').trim()
      coverUrl = normalizeImageUrl(data.thumbnail_url)
    }

    const vid = new URL(url).searchParams.get('v')
    if (vid) {
      try {
        const pageRes = await fetch(`https://www.youtube.com/watch?v=${vid}`, {
          headers: { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8' },
          signal: AbortSignal.timeout(15_000),
        })
        if (pageRes.ok) {
          const html = await pageRes.text()
          const kwRaw = metaContent(html, 'keywords')
          if (kwRaw) {
            keywords = kwRaw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          }
          const lenMatch = /"lengthSeconds":"(\d+)"/.exec(html)
          durationSec = lenMatch
            ? Number(lenMatch[1])
            : parseIsoDuration(metaContent(html, 'duration'))
          const relMatch = /Released on:\s*(\d{4}-\d{2}-\d{2})/.exec(html)
          releaseYear = parseYear(
            relMatch?.[1] ?? /"publishDate":"(\d{4}-\d{2}-\d{2})"/.exec(html)?.[1],
          )
          const descMatch = /"shortDescription":"((?:\\.|[^"\\])*)"/.exec(html)
          if (descMatch) {
            try {
              const desc = JSON.parse(`"${descMatch[1]}"`) as string
              const lines = desc
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean)
              const trackLineIdx = lines.findIndex((l) => l.includes(' · '))
              if (trackLineIdx >= 0 && lines[trackLineIdx + 1]) {
                const candidateAlbum = lines[trackLineIdx + 1]
                if (!/^(℗|Released on:|Auto-generated|Provided to)/i.test(candidateAlbum)) {
                  album = candidateAlbum
                }
              }
            } catch {}
          }
        }
      } catch {}
    }

    return { platform, url, title, artist, album, coverUrl, durationSec, releaseYear, keywords }
  }

  if (platform === 'netease') {
    const res = await fetch(url, {
      headers: { 'User-Agent': DESKTOP_UA },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) return { platform, url }
    const html = await res.text()
    const rawImg = normalizeImageUrl(metaContent(html, 'og:image'))
    const coverUrl = rawImg ? `${rawImg.split('?')[0]}?param=1080y1080` : undefined
    const dur = Number(metaContent(html, 'music:duration'))
    return {
      platform,
      url,
      title: metaContent(html, 'og:title'),
      artist: metaContent(html, 'og:music:artist'),
      album: metaContent(html, 'og:music:album'),
      coverUrl,
      durationSec: dur > 0 ? dur : undefined,
      releaseYear: parseYear(metaContent(html, 'music:release_date')),
    }
  }

  const res = await fetch(url, {
    headers: { 'User-Agent': DESKTOP_UA },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) return { platform, url }
  const html = await res.text()
  const rawImg = normalizeImageUrl(metaContent(html, 'og:image'))
  let title: string | undefined
  let artist: string | undefined
  let album: string | undefined
  let durationSec: number | undefined
  let releaseYear: number | undefined
  const initMatch = /window\.__INITIAL_DATA__\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/.exec(html)
  if (initMatch) {
    const jsonLike = initMatch[1].replace(/:\s*undefined\b/g, ':null')
    try {
      const parsed = JSON.parse(jsonLike) as {
        detail?: {
          title?: string
          singer?: { name?: string }[]
          albumName?: string
          interval?: number
          time_public?: string
        }
      }
      title = parsed.detail?.title
      artist = parsed.detail?.singer
        ?.map((s) => s.name)
        .filter(Boolean)
        .join(' / ')
      album = parsed.detail?.albumName
      if (parsed.detail?.interval && parsed.detail.interval > 0)
        durationSec = parsed.detail.interval
      releaseYear = parseYear(parsed.detail?.time_public)
    } catch {}
  }
  return {
    platform,
    url,
    title,
    artist,
    album,
    coverUrl: rawImg?.replace('T002R300x300', 'T002R800x800'),
    durationSec,
    releaseYear,
  }
}

const T2S_PAIRS =
  '丟丢並并乾干亂乱亙亘亞亚佇伫佈布佔占併并來来侖仑侶侣侷局俁俣係系俔伣俠侠俬私俱具倀伥倆俩倈俫倉仓個个們们倖幸倣仿倫伦偉伟側侧偵侦偽伪傑杰傖伧傘伞備备傢家傭佣傯偬傳传傴伛債债傷伤傾倾僂偻僅仅僇戮僉佥僑侨僕仆僞伪僥侥僨偾僱雇價价儀仪儂侬億亿儈侩儉俭儐傧儔俦儕侪儘尽償偿優优儲储儷俪儸㑩儺傩儻傥儼俨兇凶兌兑兒儿兗兖內内兩两冊册冪幂凈净凍冻凜凛凱凯別别刪删剄刭則则剋克剎刹剗刬剛刚剝剥剮剐剴剀創创剷铲劃划劇剧劉刘劊刽劌刿劍剑劏㓥劑剂劚㔉勁劲動动勗勖務务勛勋勝胜勞劳勢势勩勚勱劢勳勋勵励勸劝勻匀匭匦匯汇匱匮區区協协卹恤卻却厙厍厠厕厭厌厲厉厴厣參参叄叁叢丛吒咤吢吣吳吴吶呐呂吕咷啕咼呙員员唄呗唚吣唸念問问啓启啞哑啟启啢唡喎㖞喚唤喨亮喪丧喫吃喬乔單单喲哟嗆呛嗇啬嗊唝嗎吗嗚呜嗩唢嗶哔嘆叹嘍喽嘔呕嘖啧嘗尝嘜唛嘩哗嘮唠嘯啸嘰叽嘵哓嘸呒嘽啴噓嘘噚㖊噝咝噠哒噥哝噦哕噯嗳噲哙噴喷噸吨噹当嚀咛嚇吓嚌哜嚐尝嚕噜嚙啮嚥咽嚦呖嚨咙嚮向嚲亸嚳喾嚴严嚶嘤囀啭囁嗫囂嚣囅冁囈呓囉啰囍禧囑嘱囓啮囪囱圇囵國国圍围園园圓圆圖图團团垵埯埡垭埰采執执堅坚堊垩堖垴堝埚堯尧報报場场塊块塋茔塏垲塒埘塗涂塚冢塢坞塤埙塵尘塹堑墊垫墜坠墮堕墳坟墶垯墻墙墾垦壇坛壋垱壎埙壓压壘垒壙圹壚垆壜坛壞坏壟垄壠垅壢坜壩坝壪塆壯壮壺壶壼壸壽寿夠够夢梦夥伙夾夹奐奂奧奥奩奁奪夺奬奖奮奋奼姹妝妆姊姐姍姗姦奸姪侄娛娱婁娄婦妇婭娅媧娲媯妫媼媪媽妈嫋袅嫗妪嫵妩嫻娴嫿婳嬀妫嬃媭嬈娆嬋婵嬌娇嬙嫱嬝袅嬡嫒嬤嬷嬪嫔嬰婴嬸婶孃娘孌娈孫孙學学孿孪宮宫寢寝實实寧宁審审寫写寬宽寵宠寶宝尅克將将專专尋寻對对導导尷尴屆届屍尸屓屃屜屉屢屡層层屨屦屬属岡冈峯峰峴岘島岛峽峡崍崃崑昆崗岗崙仑崢峥崬岽嵐岚嶁嵝嶄崭嶇岖嶔嵚嶗崂嶠峤嶢峣嶧峄嶨峃嶮崄嶴岙嶸嵘嶺岭嶼屿嶽岳巋岿巒峦巔巅巖岩巰巯帥帅師师帳帐帶带幀帧幃帏幗帼幘帻幟帜幣币幫帮幬帱幹干幾几庫库廁厕廂厢廄厩廈厦廎庼廚厨廝厮廟庙廠厂廡庑廢废廣广廩廪廬庐廳厅廻回弒弑弔吊弳弪張张強强彆别彈弹彌弥彎弯彙汇彞彝彠彟彥彦彿佛後后徑径從从徠徕復复徬彷徵征徹彻恆恒恥耻悅悦悞悮悳德悵怅悶闷悽凄惡恶惱恼惲恽惻恻愛爱愜惬愨悫愴怆愷恺愾忾慄栗慇殷態态慍愠慘惨慚惭慟恸慣惯慤悫慪怄慫怂慮虑慳悭慶庆慼戚慾欲憂忧憊惫憐怜憑凭憒愦憖慭憚惮憤愤憫悯憮怃憲宪憶忆懃勤懇恳應应懌怿懍懔懞蒙懟怼懣懑懨恹懮忧懲惩懶懒懷怀懸悬懺忏懼惧懾慑戀恋戇戆戔戋戧戗戩戬戰战戱戯戲戏戶户拋抛挩捝挾挟捨舍捫扪捲卷掃扫掄抡掗挜掙挣掛挂採采揀拣揚扬換换揮挥搆构損损搖摇搗捣搥捶搧扇搨拓搵揾搶抢搾榨摀捂摑掴摜掼摟搂摯挚摳抠摶抟摺折摻掺撈捞撏挦撐撑撓挠撚捻撝㧑撟挢撢掸撣掸撥拨撫抚撲扑撳揿撻挞撾挝撿捡擁拥擄掳擇择擊击擋挡擓㧟擔担據据擠挤擣捣擬拟擯摈擰拧擱搁擲掷擴扩擷撷擺摆擻擞擼撸擾扰攄摅攆撵攏拢攔拦攖撄攙搀攛撺攜携攝摄攢攒攣挛攤摊攪搅攬揽敗败敘叙敵敌數数斂敛斃毙斆敩斕斓斬斩斷断於于昇升時时晉晋晝昼暈晕暉晖暘旸暢畅暫暂暱昵曄晔曆历曇昙曉晓曏向曖暧曠旷曨昽曬晒書书會会朧胧東东枒丫柵栅桿杆梔栀梘枧條条梟枭梲棁棄弃棖枨棗枣棟栋棡㭎棧栈棲栖棶梾椏桠楊杨楓枫楨桢業业極极榖谷榪杩榮荣榲榅榿桤構构槍枪槓杠槖橐槤梿槧椠槨椁槳桨樁桩樂乐樅枞樑梁樓楼標标樞枢樣样樸朴樹树樺桦橈桡橋桥機机橢椭橫横檁檩檉柽檔档檜桧檝楫檟槚檢检檣樯檮梼檯台檳槟檸柠檻槛櫃柜櫓橹櫚榈櫛栉櫝椟櫞橼櫟栎櫥橱櫧槠櫨栌櫪枥櫫橥櫬榇櫱蘖櫳栊櫸榉櫺棂櫻樱欄栏權权欏椤欒栾欖榄欞棂欵款欽钦歎叹歐欧歛敛歟欤歡欢歲岁歷历歸归歿殁殘残殞殒殤殇殨㱮殫殚殮殓殯殡殰㱩殲歼殺杀殼壳毀毁毆殴毬球毿毵氂牦氈毡氌氇氣气氫氢氬氩氳氲氹凼氾泛汎泛汙污決决沍冱沒没沖冲況况洩泄洶汹浹浃涇泾涼凉淒凄淚泪淥渌淨净淪沦淵渊淶涞淺浅渙涣減减渢沨渦涡測测渾浑湊凑湞浈湧涌湯汤溈沩準准溝沟溫温溮浉溳涢溼湿滄沧滅灭滌涤滎荥滙汇滬沪滯滞滲渗滷卤滸浒滻浐滾滚滿满漁渔漊溇漚沤漢汉漣涟漬渍漲涨漵溆漸渐漿浆潁颍潑泼潔洁潙沩潛潜潤润潯浔潰溃潷滗潿涠澀涩澆浇澇涝澐沄澗涧澠渑澤泽澦滪澩泶澮浍澱淀濁浊濃浓濕湿濘泞濚溁濜浕濟济濤涛濫滥濬浚濰潍濱滨濺溅濼泺濾滤瀂澛瀅滢瀆渎瀇㲿瀉泻瀋沈瀏浏瀕濒瀘泸瀝沥瀟潇瀠潆瀦潴瀧泷瀨濑瀰弥瀲潋瀾澜灃沣灄滠灑洒灕漓灘滩灝灏灠漤灣湾灤滦灧滟災灾為为烏乌烴烃無无煉炼煒炜煙烟煢茕煥焕煩烦煬炀煱㶽熅煴熒荧熗炝熱热熲颎熾炽燁烨燄焰燈灯燉炖燐磷燒烧燙烫燜焖營营燦灿燬毁燭烛燴烩燶㶶燻熏燼烬燾焘燿耀爍烁爐炉爛烂爭争爲为爺爷爾尔牀床牆墙牋笺牘牍牽牵犖荦犢犊犧牺狀状狹狭狽狈猙狰猶犹猻狲獁犸獃呆獄狱獅狮獎奖獨独獪狯獫猃獮狝獰狞獱㺍獲获獵猎獷犷獸兽獺獭獻献獼猕玀猡現现琺珐琿珲瑋玮瑒玚瑣琐瑤瑶瑩莹瑪玛瑯琅瑲玱璉琏璡琎璣玑璦瑷璫珰環环璵玙璽玺瓊琼瓏珑瓔璎瓚瓒甌瓯甕瓮產产産产畝亩畢毕畫画異异當当疇畴疊叠痀佝痙痉痠酸痾疴瘂痖瘋疯瘍疡瘓痪瘞瘗瘡疮瘧疟瘮瘆瘲疭瘺瘘瘻瘘療疗癆痨癇痫癉瘅癒愈癘疠癟瘪癡痴癢痒癤疖癥症癧疬癩癞癬癣癭瘿癮瘾癰痈癱瘫癲癫發发皁皂皚皑皰疱皸皲皺皱盃杯盜盗盞盏盡尽監监盤盘盧卢盪荡眞真眥眦眾众睏困睜睁睞睐睪睾瞇眯瞘眍瞜䁖瞞瞒瞭了瞶瞆瞼睑矓眬矚瞩矯矫砲炮硏研硜硁硤硖硨砗硯砚碩硕碭砀碸砜確确碼码磑硙磚砖磣碜磧碛磯矶磽硗磾䃅礄硚礆硷礎础礙碍礡礴礦矿礪砺礫砾礬矾礮炮礱砻祕秘祿禄禍祸禎祯禕祎禡祃禦御禪禅禮礼禰祢禱祷禿秃秈籼稅税稈秆稏䅉稜棱稟禀種种稱称穀谷穇䅟穌稣積积穎颖穠秾穡穑穢秽穩稳穫获穭稆窩窝窪洼窮穷窯窑窵窎窶窭窺窥竄窜竅窍竇窦竈灶竊窃竪竖競竞筆笔筍笋筧笕筴䇲箇个箋笺箎篪箏筝箝钳節节範范築筑篋箧篔筼篤笃篩筛篳筚簀箦簆筘簍篓簞箪簡简簣篑簫箫簷檐簹筜簽签簾帘籃篮籌筹籐藤籙箓籛篯籜箨籟籁籠笼籤签籩笾籪簖籬篱籮箩籲吁粧妆粵粤糝糁糞粪糧粮糰团糲粝糴籴糶粜糹纟糾纠紀纪紂纣約约紅红紆纡紇纥紈纨紉纫紋纹納纳紐纽紓纾純纯紕纰紖纼紗纱紘纮紙纸級级紛纷紜纭紝纴紡纺紬䌷紮扎細细紱绂紲绁紳绅紵纻紹绍紺绀紼绋紿绐絀绌終终絃弦組组絅䌹絆绊絎绗結结絕绝絛绦絝绔絞绞絡络絢绚給给絨绒絰绖統统絲丝絳绛絶绝絹绢綁绑綃绡綆绠綈绨綉绣綌绤綏绥綐䌼綑捆經经綜综綞缍綠绿綢绸綣绻綫线綬绶維维綯绹綰绾綱纲網网綳绷綴缀綵彩綸纶綹绺綺绮綻绽綽绰綾绫綿绵緄绲緇缁緊紧緋绯緑绿緒绪緓绬緔绱緗缃緘缄緙缂線线緝缉緞缎締缔緡缗緣缘緦缌編编緩缓緬缅緯纬緱缑緲缈練练緶缏緹缇緻致縈萦縉缙縊缢縋缒縐绉縑缣縕缊縗缞縛缚縝缜縞缟縟缛縣县縧绦縫缝縭缡縮缩縱纵縲缧縳䌸縴纤縵缦縶絷縷缕縹缥總总績绩繃绷繅缫繆缪繒缯織织繕缮繚缭繞绕繡绣繢缋繩绳繪绘繫系繭茧繮缰繯缳繰缲繳缴繸䍁繹绎繼继繽缤繾缱繿䍀纈缬纊纩續续纍累纏缠纓缨纔才纖纤纘缵纜缆缽钵罃䓨罈坛罌罂罎坛罣挂罰罚罵骂罷罢羅罗羆罴羈羁羋芈羣群羥羟羨羡義义羶膻習习翫玩翬翚翹翘翺翱翽翙耬耧耮耢聖圣聞闻聯联聰聪聲声聳耸聵聩聶聂職职聹聍聽听聾聋肅肃脅胁脈脉脛胫脣唇脫脱脹胀腎肾腖胨腡脶腦脑腫肿腳脚腸肠膃腽膕腘膚肤膞䏝膠胶膩腻膽胆膾脍膿脓臉脸臍脐臏膑臘腊臚胪臟脏臠脔臢臜臥卧臨临臺台與与興兴舉举舊旧舖铺艙舱艤舣艦舰艫舻艱艰艷艳芻刍苧苎茲兹荊荆荳豆莊庄莖茎莢荚莧苋菓果華华菸烟萇苌萊莱萬万萵莴葉叶葒荭著着葤荮葦苇葯药葷荤蒐搜蒓莼蒔莳蒞莅蒼苍蓀荪蓆席蓋盖蓮莲蓯苁蓽荜蔔卜蔞蒌蔣蒋蔥葱蔦茑蔭荫蔴麻蕁荨蕆蒇蕎荞蕒荬蕓芸蕕莸蕘荛蕢蒉蕩荡蕪芜蕭萧蕷蓣薀蕰薈荟薊蓟薌芗薑姜薔蔷薘荙薟莶薦荐薩萨薳䓕薴苎薺荠藉借藍蓝藎荩藝艺藥药藪薮藭䓖藴蕴藶苈藷薯藹蔼藺蔺蘀萚蘄蕲蘆芦蘇苏蘊蕴蘋苹蘚藓蘞蔹蘢茏蘭兰蘺蓠蘿萝虆蔂處处虛虚虜虏號号虧亏虯虬蛺蛱蛻蜕蜆蚬蝕蚀蝟猬蝦虾蝨虱蝸蜗螄蛳螞蚂螢萤螮䗖螻蝼螿螀蟄蛰蟈蝈蟎螨蟣虮蟬蝉蟯蛲蟲虫蟶蛏蟻蚁蠅蝇蠆虿蠍蝎蠐蛴蠑蝾蠔蚝蠟蜡蠣蛎蠧蠹蠨蟏蠱蛊蠶蚕蠻蛮衆众衊蔑術术衚胡衛卫衝冲袞衮袴绔裊袅裏里補补裝装裡里製制複复褌裈褘袆褲裤褳裢褸褛褻亵襇裥襏袯襖袄襝裣襠裆襤褴襪袜襬䙓襯衬襲袭襴襕覈核見见覎觃規规覓觅視视覘觇覡觋覥觍覦觎親亲覬觊覯觏覲觐覷觑覺觉覽览覿觌觀观觴觞觶觯觸触訁讠訂订訃讣計计訊讯訌讧討讨訐讦訒讱訓训訕讪訖讫託托記记訛讹訝讶訟讼訢䜣訣诀訥讷訩讻訪访設设許许訴诉訶诃診诊註注証证詁诂詆诋詎讵詐诈詒诒詔诏評评詖诐詗诇詘诎詛诅詞词詠咏詡诩詢询詣诣試试詩诗詫诧詬诟詭诡詮诠詰诘話话該该詳详詵诜詼诙詿诖誄诔誅诛誆诓誇夸誌志認认誑诳誒诶誕诞誘诱誚诮語语誠诚誡诫誣诬誤误誥诰誦诵誨诲說说説说誰谁課课誶谇誹诽誼谊誾訚調调諂谄諄谆談谈諉诿請请諍诤諏诹諑诼諒谅論论諗谂諛谀諜谍諝谞諞谝諡谥諢诨諤谔諦谛諧谐諫谏諭谕諮谘諱讳諳谙諶谌諷讽諸诸諺谚諼谖諾诺謀谋謁谒謂谓謄誊謅诌謊谎謎谜謐谧謔谑謖谡謗谤謙谦謚谥講讲謝谢謠谣謡谣謨谟謫谪謬谬謭谫謳讴謹谨謾谩譁哗譅䜧證证譎谲譏讥譖谮識识譙谯譚谭譜谱譟噪譫谵譯译議议譴谴護护譸诪譽誉譾谫讀读變变讋詟讌䜩讎雠讒谗讓让讕谰讖谶讚赞讜谠讞谳豈岂豎竖豐丰豔艳豬猪豶豮貍狸貓猫貙䝙貝贝貞贞貟贠負负財财貢贡貧贫貨货販贩貪贪貫贯責责貯贮貰贳貲赀貳贰貴贵貶贬買买貸贷貺贶費费貼贴貽贻貿贸賀贺賁贲賂赂賃赁賄贿賅赅資资賈贾賊贼賑赈賒赊賓宾賕赇賙赒賚赉賜赐賞赏賠赔賡赓賢贤賣卖賤贱賦赋賧赕質质賫赍賬账賭赌賰䞐賴赖賵赗賸剩賺赚賻赙購购賽赛賾赜贄贽贅赘贇赟贈赠贊赞贋赝贍赡贏赢贐赆贓赃贔赑贖赎贗赝贛赣贜赃赬赪趕赶趙赵趨趋趲趱跡迹跤交跼局踐践踡蜷踰逾踴踊蹌跄蹕跸蹟迹蹣蹒蹤踪蹧糟蹺跷躂跶躉趸躊踌躋跻躍跃躑踯躒跞躓踬躕蹰躚跹躡蹑躥蹿躦躜躪躏軀躯車车軋轧軌轨軍军軑轪軒轩軔轫軛轭軟软軤轷軫轸軲轱軸轴軹轵軺轺軻轲軼轶軾轼較较輅辂輇辁輈辀載载輊轾輒辄輓挽輔辅輕轻輛辆輜辎輝辉輞辋輟辍輥辊輦辇輩辈輪轮輬辌輯辑輳辏輸输輻辐輾辗輿舆轀辒轂毂轄辖轅辕轆辘轉转轍辙轎轿轔辚轝舆轟轰轡辔轢轹轤轳辦办辭辞辮辫辯辩農农迴回逕迳這这連连週周進进遊游運运過过達达違违遙遥遜逊遞递遠远適适遯遁遲迟遷迁選选遺遗遼辽邁迈還还邇迩邊边邏逻邐逦郟郏郵邮鄆郓鄉乡鄒邹鄔邬鄖郧鄧邓鄭郑鄰邻鄲郸鄴邺鄶郐鄺邝酇酂酈郦醃腌醖酝醜丑醞酝醫医醬酱醱酦醼宴釀酿釁衅釃酾釅酽釋释釐厘釒钅釓钆釔钇釕钌釗钊釘钉釙钋針针釣钓釤钐釦扣釧钏釩钒釵钗釷钍釹钕釺钎鈀钯鈁钫鈃钘鈄钭鈈钚鈉钠鈍钝鈎钩鈐钤鈑钣鈒钑鈔钞鈕钮鈞钧鈣钙鈥钬鈦钛鈧钪鈮铌鈰铈鈳钶鈴铃鈷钴鈸钹鈹铍鈺钰鈽钸鈾铀鈿钿鉀钾鉅钜鉈铊鉉铉鉋铇鉍铋鉑铂鉕钷鉗钳鉚铆鉛铅鉞钺鉢钵鉤钩鉦钲鉨鿭鉬钼鉭钽鉶铏鉸铰鉺铒鉻铬鉿铪銀银銃铳銅铜銍铚銑铣銓铨銖铢銘铭銚铫銛铦銜衔銠铑銣铷銥铱銦铟銨铵銩铥銪铕銫铯銬铐銱铞銲焊銳锐銷销銹锈銻锑銼锉鋁铝鋃锒鋅锌鋇钡鋌铤鋏铗鋒锋鋙铻鋝锊鋟锓鋣铘鋤锄鋥锃鋦锔鋨锇鋩铓鋪铺鋭锐鋮铖鋯锆鋰锂鋱铽鋶锍鋸锯鋼钢錁锞錄录錆锖錇锫錈锩錏铔錐锥錒锕錕锟錘锤錙锱錚铮錛锛錟锬錠锭錡锜錢钱錦锦錨锚錩锠錫锡錮锢錯错録录錳锰錶表錸铼鍀锝鍁锨鍃锪鍆钔鍇锴鍈锳鍊炼鍋锅鍍镀鍔锷鍘铡鍚钖鍛锻鍠锽鍤锸鍥锲鍩锘鍬锹鍰锾鍵键鍶锶鍺锗鍾钟鎂镁鎄锿鎇镅鎊镑鎔镕鎖锁鎗枪鎘镉鎚锤鎛镈鎡镃鎢钨鎣蓥鎦镏鎧铠鎩铩鎪锼鎬镐鎮镇鎰镒鎲镋鎳镍鎵镓鎶鿔鎸镌鎿镎鏃镞鏇镟鏈链鏌镆鏍镙鏐镠鏑镝鏗铿鏘锵鏜镗鏝镘鏞镛鏟铲鏡镜鏢镖鏤镂鏨錾鏰镚鏵铧鏷镤鏹镪鏺䥽鏽锈鐃铙鐋铴鐐镣鐒铹鐓镦鐔镡鐘钟鐙镫鐝镢鐠镨鐦锎鐧锏鐨镄鐫镌鐮镰鐯䦃鐲镯鐳镭鐵铁鐶镮鐸铎鐺铛鐿镱鑄铸鑈鿭鑊镬鑌镔鑑鉴鑒鉴鑔镲鑕锧鑞镴鑠铄鑣镳鑥镥鑭镧鑰钥鑱镵鑲镶鑷镊鑹镩鑼锣鑽钻鑾銮鑿凿钁䦆長长門门閂闩閃闪閆闫閈闬閉闭開开閌闶閎闳閏闰閑闲閒闲間间閔闵閘闸閡阂関关閣阁閥阀閧哄閨闺閩闽閫阃閬阆閭闾閱阅閲阅閶阊閹阉閻阎閼阏閽阍閾阈閿阌闃阒闆板闇暗闈闱闊阔闋阕闌阑闍阇闐阗闒阘闓闿闔阖闕阙闖闯闘斗關关闞阚闠阓闡阐闢辟闤阛闥闼阨厄阪坂陘陉陝陕陞升陣阵陰阴陳陈陸陆陽阳隄堤隉陧隊队階阶隕陨際际隨随險险隱隐隴陇隸隶隻只雋隽雖虽雙双雛雏雜杂雞鸡離离難难雲云電电霑沾霢霡霧雾霽霁靂雳靄霭靆叇靈灵靉叆靚靓靜静靦腼靨靥靷纼鞀鼗鞏巩鞝绱鞽鞒韁缰韃鞑韉鞯韋韦韌韧韍韨韓韩韙韪韜韬韞韫韮韭韻韵響响頁页頂顶頃顷項项順顺頇顸須须頊顼頌颂頎颀頏颃預预頑顽頒颁頓顿頗颇領领頜颌頡颉頤颐頦颏頭头頮颒頰颊頲颋頴颕頷颔頸颈頹颓頻频頽颓顆颗題题額额顎颚顏颜顒颙顓颛顔颜願愿顙颡顛颠類类顢颟顥颢顧顾顫颤顬颥顯显顰颦顱颅顳颞顴颧風风颭飐颮飑颯飒颱台颳刮颶飓颸飔颺飏颻飖颼飕飀飗飄飘飆飙飈飚飛飞飠饣飢饥飣饤飥饦飩饨飪饪飫饫飭饬飯饭飲饮飴饴飼饲飽饱飾饰飿饳餃饺餄饸餅饼餉饷養养餌饵餎饹餏饻餑饽餒馁餓饿餕馂餖饾餘余餚肴餛馄餜馃餞饯餡馅館馆餬糊餱糇餳饧餵喂餶馉餷馇餺馎餼饩餽馈餾馏餿馊饁馌饃馍饅馒饈馐饉馑饊馓饋馈饌馔饑饥饒饶饗飨饜餍饞馋饢馕馬马馭驭馮冯馱驮馳驰馴驯馹驲駁驳駐驻駑驽駒驹駔驵駕驾駘骀駙驸駛驶駝驼駟驷駡骂駢骈駭骇駰骃駱骆駸骎駿骏騁骋騂骍騅骓騌骔騍骒騎骑騏骐騖骛騙骗騤骙騧䯄騫骞騭骘騮骝騰腾騶驺騷骚騸骟騾骡驀蓦驁骜驂骖驃骠驄骢驅驱驊骅驌骕驍骁驏骣驕骄驗验驚惊驛驿驟骤驢驴驤骧驥骥驦骦驪骊驫骉骯肮髏髅髒脏體体髕髌髖髋髮发鬀剃鬆松鬍胡鬚须鬢鬓鬥斗鬧闹鬨哄鬩阋鬭斗鬮阄鬱郁鬹鬶魎魉魘魇魚鱼魛鱽魢鱾魨鲀魯鲁魴鲂魷鱿魺鲄鮁鲅鮃鲆鮊鲌鮋鲉鮍鲏鮎鲇鮐鲐鮑鲍鮒鲋鮓鲊鮚鲒鮜鲘鮝鲞鮞鲕鮣䲟鮦鲖鮪鲔鮫鲛鮭鲑鮮鲜鮳鲓鮶鲪鮺鲝鯀鲧鯁鲠鯇鲩鯉鲤鯊鲨鯒鲬鯔鲻鯕鲯鯖鲭鯛鲷鯝鲴鯡鲱鯢鲵鯤鲲鯧鲳鯨鲸鯪鲮鯫鲰鯰鲶鯴鲺鯷鳀鯽鲫鯿鳊鰁鳈鰂鲗鰃鳂鰆䲠鰈鲽鰉鳇鰍鳅鰏鲾鰐鳄鰒鳆鰓鳃鰜鳒鰟鳑鰠鳋鰣鲥鰥鳏鰧䲢鰨鳎鰩鳐鰭鳍鰮鳁鰱鲢鰲鳌鰳鳓鰵鳘鰷鲦鰹鲣鰺鲹鰻鳗鰼鳛鰾鳔鱂鳉鱅鳙鱈鳕鱉鳖鱒鳟鱔鳝鱖鳜鱗鳞鱘鲟鱝鲼鱟鲎鱠鲙鱣鳣鱤鳡鱧鳢鱨鲿鱭鲚鱯鳠鱷鳄鱸鲈鱺鲡鳥鸟鳧凫鳩鸠鳬凫鳲鸤鳳凤鳴鸣鳶鸢鳾䴓鴆鸩鴇鸨鴉鸦鴒鸰鴕鸵鴛鸳鴝鸲鴞鸮鴟鸱鴣鸪鴦鸯鴨鸭鴯鸸鴰鸹鴴鸻鴷䴕鴻鸿鴿鸽鵁䴔鵂鸺鵃鸼鵐鹀鵑鹃鵒鹆鵓鹁鵜鹈鵝鹅鵠鹄鵡鹉鵪鹌鵬鹏鵮鹐鵯鹎鵲鹊鵷鹓鵾鹍鶄䴖鶇鸫鶉鹑鶊鹒鶓鹋鶖鹙鶘鹕鶚鹗鶡鹖鶥鹛鶩鹜鶪䴗鶬鸧鶯莺鶲鹟鶴鹤鶹鹠鶺鹡鶻鹘鶼鹣鷀鹚鷁鹢鷂鹞鷄鸡鷈䴘鷊鹝鷓鹧鷖鹥鷗鸥鷙鸷鷚鹨鷥鸶鷦鹪鷫鹔鷯鹩鷲鹫鷳鹇鷸鹬鷹鹰鷺鹭鷽鸴鷿䴙鸂㶉鸇鹯鸌鹱鸏鹲鸕鸬鸘鹴鸚鹦鸛鹳鸝鹂鸞鸾鹵卤鹹咸鹺鹾鹼碱鹽盐麗丽麤粗麥麦麩麸麪面麯曲麴麹麵面麼么麽么黃黄黌黉點点黨党黲黪黴霉黶黡黷黩黽黾黿鼋鼇鳌鼈鳖鼉鼍鼕冬鼴鼹齊齐齋斋齎赍齏齑齒齿齔龀齕龁齗龂齙龅齜龇齟龃齠龆齡龄齣出齦龈齧啮齩咬齪龊齬龉齲龋齶腭齷龌龍龙龎厐龐庞龑䶮龔龚龕龛龜龟'

const T2S = new Map<string, string>()
for (let i = 0; i < T2S_PAIRS.length; i += 2) {
  T2S.set(T2S_PAIRS[i], T2S_PAIRS[i + 1])
}
function toSimplified(s: string): string {
  return s.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, (ch) => T2S.get(ch) ?? ch)
}

function norm(s: string): string {
  return toSimplified(s)
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】/g, ' ')
    .replace(/[\s\-_.,·•/&+'"’‘“”!?:;~`《》「」『』，。！？：；、—～]+/g, '')
}

function splitArtists(raw: string): string[] {
  return raw
    .split(/\s*(?:,|&|\/|、|\bfeat\.?\b|\bft\.?\b|×)\s*/i)
    .map((s) => norm(s))
    .filter((s) => s.length >= 2 || CJK_RE.test(s))
}

function cjkChars(s: string): string[] {
  return s.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []
}

export function artistsMatch(sourceArtist: string, candidateArtist: string): boolean {
  const a = splitArtists(sourceArtist)
  const b = splitArtists(candidateArtist)
  if (a.length === 0 || b.length === 0) return false
  return a.some((x) =>
    b.some((y) => {
      if (x === y || x.includes(y) || y.includes(x)) return true
      const cx = cjkChars(x)
      const cy = cjkChars(y)
      if (cx.length >= 3 && cx.length === cy.length) {
        const setY = new Set(cy)
        const shared = cx.filter((ch) => setY.has(ch)).length
        return shared / cx.length >= 0.5
      }
      return false
    }),
  )
}

function titlesMatch(candidateTitle: string, title?: string, keywords?: string[]): boolean {
  const cand = norm(candidateTitle)
  if (!cand) return false
  const targets = [title, ...(keywords ?? [])]
    .filter((v): v is string => !!v)
    .map((v) => norm(v))
    .filter(Boolean)
  return targets.some((t) => cand === t)
}

export function selectItunesMatch(
  candidates: ItunesCandidate[],
  query: {
    title?: string
    keywords?: string[]
    artist: string
    durationSec?: number
    releaseYear?: number
    album?: string
  },
): ItunesCandidate[] {
  const filtered = candidates.filter((c) => {
    if (!c.artistName || !artistsMatch(query.artist, c.artistName)) return false
    if (query.durationSec !== undefined) {
      if (!c.trackTimeMillis) return false
      if (Math.abs(c.trackTimeMillis / 1000 - query.durationSec) > 3) return false
    } else if (!titlesMatch(c.trackName, query.title, query.keywords)) {
      return false
    }
    return true
  })

  const normAlbum = query.album ? norm(query.album) : ''
  const score = (c: ItunesCandidate): number => {
    let s = 0
    if (query.durationSec !== undefined && c.trackTimeMillis) {
      s -= Math.abs(c.trackTimeMillis / 1000 - query.durationSec) * 10
    }
    const yr = parseYear(c.releaseDate)
    if (query.releaseYear !== undefined && yr !== undefined) {
      s -= Math.abs(yr - query.releaseYear) * 5
    }
    if (normAlbum && c.collectionName && norm(c.collectionName).includes(normAlbum)) {
      s += 15
    }
    if (c.collectionName && COMPILATION_RE.test(c.collectionName)) s -= 12
    if (LIVE_RE.test(c.trackName)) s -= 8
    return s
  }

  return filtered.toSorted((a, b) => score(b) - score(a))
}

async function queryItunes(
  term: string,
  country: string,
  limit: number,
): Promise<ItunesCandidate[]> {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=${limit}&country=${encodeURIComponent(country)}`,
    { signal: AbortSignal.timeout(15_000) },
  )
  if (!res.ok) return []
  const json = (await res.json()) as { results?: ItunesCandidate[] }
  return json.results ?? []
}

async function matchItunes(meta: {
  title: string
  artist: string
  album?: string
  durationSec?: number
  releaseYear?: number
  keywords?: string[]
  country: string
}): Promise<ItunesCandidate[]> {
  const byId = new Map<number, ItunesCandidate>()
  const add = (list: ItunesCandidate[]) => {
    for (const item of list) {
      if (item.trackId && !byId.has(item.trackId)) byId.set(item.trackId, item)
    }
  }

  const titleVariants = new Set<string>()
  if (meta.title) titleVariants.add(meta.title)
  for (const kw of meta.keywords ?? []) {
    if (CJK_RE.test(kw) && norm(kw) !== norm(meta.artist)) titleVariants.add(kw)
  }

  const storefronts = [...new Set([meta.country, 'us'])]
  for (const storefront of storefronts) {
    for (const variant of [...titleVariants].slice(0, 4)) {
      add(await queryItunes(`${variant} ${meta.artist}`.trim(), storefront, 10))
    }
    const ranked = selectItunesMatch([...byId.values()], meta)
    if (ranked.length > 0) return ranked

    if (meta.durationSec !== undefined && meta.artist) {
      add(await queryItunes(meta.artist, storefront, 200))
      const byArtist = selectItunesMatch([...byId.values()], meta)
      if (byArtist.length > 0) return byArtist
    }
  }
  return []
}

const VERSION_RE =
  /伴奏|消音|纯音乐|純音樂|翻唱|现场|現場|加速|降调|降調|升调|升調|\b(ktv|live|remix|dj|cover|inst|instrumental|karaoke|demo|sped up|slowed)\b/i

export interface StoreCandidate {
  id: string
  title: string
  artists: string[]
  artistIds?: string[]
  album?: string
  durationSec?: number
}

export function selectStoreMatch(
  candidates: StoreCandidate[],
  query: {
    titles: string[]
    artists: string[]
    artistIds?: string[]
    durationSec?: number
    album?: string
  },
): StoreCandidate | undefined {
  const titles = new Set(query.titles.map(norm).filter(Boolean))
  const sourceIsVersion = query.titles.some((t) => VERSION_RE.test(t))
  const ids = new Set(query.artistIds ?? [])
  const normAlbum = query.album ? norm(query.album) : ''
  const kept = candidates.filter((c) => {
    if (!sourceIsVersion && VERSION_RE.test(c.title)) return false
    if (!titles.has(norm(c.title))) return false
    const byId = c.artistIds?.some((id) => ids.has(id)) ?? false
    const byName = query.artists.some((a) => c.artists.some((ca) => artistsMatch(a, ca)))
    if (!byId && !byName) return false
    if (query.durationSec !== undefined) {
      if (c.durationSec === undefined) return false
      if (Math.abs(c.durationSec - query.durationSec) > 3) return false
    }
    return true
  })
  const score = (c: StoreCandidate) => {
    let s = 0
    if (normAlbum && c.album && norm(c.album) === normAlbum) s += 100
    if (c.album) s += 10
    if (query.durationSec !== undefined && c.durationSec !== undefined) {
      s -= Math.abs(c.durationSec - query.durationSec)
    }
    return s
  }
  const ranked = kept.toSorted((a, b) => score(b) - score(a))
  if (ranked.length > 1 && score(ranked[0]) === score(ranked[1])) return undefined
  return ranked[0]
}

async function neteasePost(params: Record<string, string>): Promise<unknown> {
  const res = await fetch('https://music.163.com/api/search/get/web', {
    method: 'POST',
    headers: {
      'User-Agent': DESKTOP_UA,
      Referer: 'https://music.163.com/',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`NetEase search ${res.status}`)
  return res.json()
}

async function neteaseArtists(artist: string): Promise<{ ids: string[]; names: string[] }> {
  const json = (await neteasePost({ s: artist, type: '100', limit: '10', offset: '0' })) as {
    result?: { artists?: { id: number; name: string; alias?: string[]; trans?: string }[] }
  }
  const ids: string[] = []
  const names: string[] = []
  for (const a of json.result?.artists ?? []) {
    const all = [a.name, ...(a.alias ?? []), ...(a.trans ? [a.trans] : [])]
    if (all.some((n) => artistsMatch(artist, n))) {
      ids.push(String(a.id))
      names.push(...all)
    }
  }
  return { ids, names }
}

async function neteaseSongs(term: string): Promise<StoreCandidate[]> {
  const json = (await neteasePost({ s: term, type: '1', limit: '30', offset: '0' })) as {
    result?: {
      songs?: {
        id: number
        name: string
        artists: { id: number; name: string }[]
        album?: { name?: string }
        duration?: number
      }[]
    }
  }
  return (json.result?.songs ?? []).map((s) => ({
    id: String(s.id),
    title: s.name,
    artists: s.artists.map((a) => a.name),
    artistIds: s.artists.map((a) => String(a.id)),
    album: s.album?.name || undefined,
    durationSec: s.duration ? s.duration / 1000 : undefined,
  }))
}

async function qqSongs(term: string): Promise<StoreCandidate[]> {
  const params = new URLSearchParams({ w: term, format: 'json', n: '30', p: '1', cr: '1' })
  const res = await fetch(`https://c.y.qq.com/soso/fcgi-bin/client_search_cp?${params}`, {
    headers: { 'User-Agent': DESKTOP_UA, Referer: 'https://y.qq.com/' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`QQ Music search ${res.status}`)
  const json = (await res.json()) as {
    data?: {
      song?: {
        list?: {
          songmid: string
          songname: string
          singer?: { name: string }[]
          albumname?: string
          interval?: number
        }[]
      }
    }
  }
  return (json.data?.song?.list ?? []).map((s) => ({
    id: s.songmid,
    title: s.songname,
    artists: (s.singer ?? []).map((a) => a.name),
    album: s.albumname || undefined,
    durationSec: s.interval || undefined,
  }))
}

async function matchStores(meta: {
  titles: string[]
  artist: string
  album?: string
  durationSec?: number
  want: { netease: boolean; qq: boolean }
}): Promise<{ netease?: StoreCandidate; qq?: StoreCandidate }> {
  const titles = [...new Set(meta.titles.filter(Boolean))].slice(0, 3)
  const found: { netease?: StoreCandidate; qq?: StoreCandidate } = {}
  let artists = [meta.artist]
  let artistIds: string[] = []
  try {
    const aliases = await neteaseArtists(meta.artist)
    artistIds = aliases.ids
    artists = [...new Set([meta.artist, ...aliases.names])]
  } catch (err) {
    console.error(
      `网易云歌手查询失败，跳过别名：${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const query = { titles, artists, artistIds, durationSec: meta.durationSec, album: meta.album }
  const run = async (name: string, search: (term: string) => Promise<StoreCandidate[]>) => {
    const pool = new Map<string, StoreCandidate>()
    try {
      for (const t of titles) {
        for (const c of await search(`${t} ${meta.artist}`)) pool.set(c.id, c)
        const hit = selectStoreMatch([...pool.values()], query)
        if (hit) return hit
      }
    } catch (err) {
      console.error(`${name}搜索失败，跳过：${err instanceof Error ? err.message : String(err)}`)
    }
    return undefined
  }
  if (meta.want.netease) found.netease = await run('网易云', neteaseSongs)
  if (meta.want.qq) found.qq = await run('QQ 音乐', qqSongs)
  return found
}

interface MusicBlockSpan {
  start: number
  end: number
  indent: string
  appleId: number
  country?: string
}

function findMusicBlocksWithAppleId(lines: string[]): MusicBlockSpan[] {
  const spans: MusicBlockSpan[] = []

  const scanRange = (start: number, end: number, indent: string) => {
    const idRe = new RegExp(`^${indent}apple_id:\\s*(\\d+)\\s*$`)
    const appleUrlRe = new RegExp(
      `^${indent}  apple:\\s*['"]?https://music\\.apple\\.com/([a-z]{2})/`,
      'i',
    )
    let appleId: number | undefined
    let country: string | undefined
    for (let i = start; i < end; i++) {
      const m = idRe.exec(lines[i])
      if (m) appleId = Number(m[1])
      const cm = appleUrlRe.exec(lines[i])
      if (cm) country = cm[1].toLowerCase()
    }
    if (appleId !== undefined) spans.push({ start, end, indent, appleId, country })
  }

  let bodyStart = 0
  if (lines[0] === '---') {
    let fmEnd = -1
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === '---') {
        fmEnd = i
        break
      }
    }
    if (fmEnd > 0) {
      bodyStart = fmEnd + 1
      let musicStart = -1
      for (let i = 1; i < fmEnd; i++) {
        if (/^music:\s*$/.test(lines[i])) {
          musicStart = i + 1
          break
        }
      }
      if (musicStart >= 0) {
        let musicEnd = fmEnd
        for (let i = musicStart; i < fmEnd; i++) {
          if (lines[i].trim() && !/^\s/.test(lines[i])) {
            musicEnd = i
            break
          }
        }
        scanRange(musicStart, musicEnd, '  ')
      }
    }
  }

  let fenceChar = ''
  let fenceLen = 0
  let fenceStart = -1
  let isMusic = false
  for (let i = bodyStart; i < lines.length; i++) {
    if (fenceChar) {
      if (isFenceClose(lines[i], fenceChar, fenceLen)) {
        if (isMusic) scanRange(fenceStart, i, '')
        fenceChar = ''
        fenceLen = 0
        isMusic = false
      }
      continue
    }
    const open = isFenceOpen(lines[i])
    if (open) {
      fenceChar = open.char
      fenceLen = open.len
      isMusic = fenceLang(open.info) === 'music'
      fenceStart = i + 1
    }
  }
  if (fenceChar && isMusic) scanRange(fenceStart, lines.length, '')

  return spans
}

export function patchPreviewInText(
  content: string,
  updates: Map<number, string>,
): { text: string; changed: number } {
  const lines = content.split('\n')
  const spans = findMusicBlocksWithAppleId(lines)
  let changed = 0
  for (const span of spans) {
    const nextPreview = updates.get(span.appleId)
    if (!nextPreview) continue
    const previewRe = new RegExp(`^${span.indent}preview:\\s*(.+?)\\s*$`)
    for (let i = span.start; i < span.end; i++) {
      const m = previewRe.exec(lines[i])
      if (!m) continue
      const current = m[1].replace(/^['"]|['"]$/g, '')
      if (current !== nextPreview) {
        lines[i] = `${span.indent}preview: ${nextPreview}`
        changed++
      }
      break
    }
  }
  return { text: lines.join('\n'), changed }
}

async function runRefresh(dryRun: boolean, defaultCountry: string): Promise<void> {
  const dirs = ['notes', 'posts'].map((d) => join(REPO_ROOT, d)).filter((d) => existsSync(d))
  const files: string[] = []
  for (const dir of dirs) {
    for (const name of readdirSync(dir)) {
      if (name.endsWith('.md') || name.endsWith('.mdx')) files.push(join(dir, name))
    }
  }

  const byCountry = new Map<string, Set<number>>()
  for (const file of files) {
    const spans = findMusicBlocksWithAppleId(readFileSync(file, 'utf8').split('\n'))
    for (const span of spans) {
      const c = span.country ?? defaultCountry
      if (!byCountry.has(c)) byCountry.set(c, new Set())
      byCountry.get(c)!.add(span.appleId)
    }
  }
  if (byCountry.size === 0) {
    console.log('No apple_id entries found.')
    return
  }

  const updates = new Map<number, string>()
  let totalIds = 0
  for (const [country, idSet] of byCountry) {
    const list = [...idSet]
    totalIds += list.length
    for (let i = 0; i < list.length; i += 20) {
      const chunk = list.slice(i, i + 20)
      const res = await fetch(
        `https://itunes.apple.com/lookup?id=${chunk.join(',')}&country=${encodeURIComponent(country)}`,
        { signal: AbortSignal.timeout(15_000) },
      )
      if (!res.ok) continue
      const json = (await res.json()) as { results?: ItunesCandidate[] }
      for (const item of json.results ?? []) {
        if (item.trackId && item.previewUrl?.startsWith(APPLE_PREVIEW_ORIGIN)) {
          updates.set(item.trackId, item.previewUrl)
        }
      }
    }
  }

  let totalChanged = 0
  for (const file of files) {
    const raw = readFileSync(file, 'utf8')
    const { text, changed } = patchPreviewInText(raw, updates)
    if (changed > 0) {
      totalChanged += changed
      if (!dryRun) writeFileSync(file, text)
      console.log(`${dryRun ? '[dry-run] ' : ''}updated ${changed} preview(s) in ${file}`)
    }
  }
  console.log(`Checked ${totalIds} track(s), updated ${totalChanged} preview URL(s).`)
}

export function formatMusicYaml(track: MusicTrack, post: boolean): string {
  const body = stringify(track, { lineWidth: 0 }).trimEnd()
  if (post) return `\`\`\`music\n${body}\n\`\`\``
  const indented = body
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n')
  return `music:\n${indented}`
}

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    urls: [],
    post: false,
    noPreview: false,
    refresh: false,
    dryRun: false,
    yes: false,
    country: 'cn',
  }
  const valueFlags = new Set(['--country', '--title', '--artist', '--album', '--cover', '--source'])
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i]
    if (raw === '--') {
      if (i === 0) continue
      opts.urls.push(...argv.slice(i + 1))
      break
    }
    const eq = raw.startsWith('--') ? raw.indexOf('=') : -1
    const flag = eq >= 0 ? raw.slice(0, eq) : raw
    const inlineVal = eq >= 0 ? raw.slice(eq + 1) : undefined
    const needVal = () => {
      const val = inlineVal ?? argv[++i]
      if (val === undefined || (inlineVal === undefined && val.startsWith('-'))) {
        throw new Error(`Missing value for ${flag}`)
      }
      return val
    }

    if (flag === '--post') opts.post = true
    else if (flag === '--no-preview') opts.noPreview = true
    else if (flag === '--refresh') opts.refresh = true
    else if (flag === '--dry-run') opts.dryRun = true
    else if (flag === '--yes' || flag === '-y') opts.yes = true
    else if (flag === '--help' || flag === '-h') {
      console.log(
        [
          'Usage:',
          '  vp run music -- <url> [more-urls...] [--post] [--no-preview] [--country cn|tw|us|jp]',
          '                 [--title T] [--artist A] [--album B] [--cover path-or-url] [--dry-run] [--yes]',
          '  vp run music -- --refresh [--country cn] [--dry-run]',
        ].join('\n'),
      )
      process.exit(0)
    } else if (valueFlags.has(flag)) {
      const val = needVal()
      if (flag === '--country') opts.country = val.toLowerCase()
      else if (flag === '--title') opts.title = val
      else if (flag === '--artist') opts.artist = val
      else if (flag === '--album') opts.album = val
      else if (flag === '--cover') opts.cover = val
      else if (flag === '--source') opts.source = val as MusicPlatformId
    } else if (raw.startsWith('-')) {
      throw new Error(`Unknown option: ${raw}`)
    } else {
      opts.urls.push(raw)
    }
  }
  return opts
}

async function promptText(label: string, fallback = ''): Promise<string> {
  if (!process.stdin.isTTY) return fallback
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  try {
    const answer = await rl.question(`${label}${fallback ? ` [${fallback}]` : ''}: `)
    return answer.trim() || fallback
  } finally {
    rl.close()
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.refresh) {
    await runRefresh(opts.dryRun, opts.country)
    return
  }
  if (opts.urls.length === 0) {
    throw new Error('Provide at least one music URL, or pass --refresh')
  }

  const parsedList: ParsedMeta[] = []
  for (const rawUrl of opts.urls) {
    parsedList.push(await fetchPlatformMeta(rawUrl, opts.country))
  }

  const primary = parsedList[0]
  const source: MusicPlatformId = opts.source ?? primary.platform
  const links: Partial<Record<MusicPlatformId, string>> = {}
  for (const item of parsedList) {
    links[item.platform] = item.url
  }

  let title = opts.title ?? parsedList.find((p) => p.title)?.title ?? ''
  let artist = opts.artist ?? parsedList.find((p) => p.artist)?.artist ?? ''
  let album = opts.album ?? parsedList.find((p) => p.album)?.album
  let coverUrl = opts.cover ?? parsedList.find((p) => p.coverUrl)?.coverUrl
  let apple_id = parsedList.find((p) => p.apple_id)?.apple_id
  let preview = opts.noPreview ? undefined : parsedList.find((p) => p.preview)?.preview
  const durationSec = parsedList.find((p) => p.durationSec !== undefined)?.durationSec
  const releaseYear = parsedList.find((p) => p.releaseYear !== undefined)?.releaseYear
  const keywords = parsedList.find((p) => p.keywords?.length)?.keywords
  let appleDurationSec: number | undefined

  if (!title) title = await promptText('歌名 (title)')
  if (!artist) artist = await promptText('歌手 (artist)')

  if (!apple_id && !opts.noPreview && title && artist) {
    const matches = await matchItunes({
      title,
      artist,
      album,
      durationSec,
      releaseYear,
      keywords,
      country: opts.country,
    })
    if (matches.length > 0) {
      let chosen: ItunesCandidate | undefined = matches[0]
      if (!opts.yes && process.stdin.isTTY) {
        console.error('\nApple iTunes 候选匹配:')
        matches.slice(0, 5).forEach((m, idx) => {
          const sec = m.trackTimeMillis ? ` (${Math.round(m.trackTimeMillis / 1000)}s)` : ''
          console.error(
            `  [${idx + 1}] ${m.trackName} — ${m.artistName}${m.collectionName ? ` · ${m.collectionName}` : ''}${sec}`,
          )
        })
        const pick = await promptText('选择编号（回车选 1，输入 0 跳过试听）', '1')
        const num = Number(pick)
        if (!Number.isInteger(num) || num === 0) chosen = undefined
        else if (num >= 1 && num <= Math.min(5, matches.length)) chosen = matches[num - 1]
      }
      if (chosen) {
        apple_id = chosen.trackId
        if (chosen.trackTimeMillis) appleDurationSec = chosen.trackTimeMillis / 1000
        if (!links.apple && chosen.trackViewUrl) links.apple = chosen.trackViewUrl
        if (chosen.previewUrl?.startsWith(APPLE_PREVIEW_ORIGIN)) preview = chosen.previewUrl
        if (
          !opts.title &&
          (source === 'ytm' || (!CJK_RE.test(title) && CJK_RE.test(chosen.trackName)))
        ) {
          title = chosen.trackName
        }
        if (!opts.album && chosen.collectionName) {
          const cleanAlbum = chosen.collectionName.replace(/\s*-\s*(Single|EP)$/i, '')
          if (!album || source === 'ytm' || (!CJK_RE.test(album) && CJK_RE.test(cleanAlbum))) {
            album = cleanAlbum
          }
        }
        if ((!coverUrl || source === 'ytm') && !opts.cover && chosen.artworkUrl100) {
          coverUrl = chosen.artworkUrl100.replace('100x100bb', '1200x1200bb')
        }
      }
    } else if (!opts.title && !CJK_RE.test(title) && keywords?.length) {
      const cjkKeyword = keywords.find((k) => CJK_RE.test(k) && norm(k) !== norm(artist))
      if (cjkKeyword) title = cjkKeyword
    }
  }

  if (title && artist && (!links.netease || !links.qq)) {
    const stores = await matchStores({
      titles: [title, ...(keywords ?? []).filter((k) => CJK_RE.test(k))],
      artist,
      album,
      durationSec: durationSec ?? appleDurationSec,
      want: { netease: !links.netease, qq: !links.qq },
    })
    const describe = (c: StoreCandidate) =>
      `${c.title} — ${c.artists.join(' / ')}${c.album ? ` · ${c.album}` : ''}${c.durationSec ? ` (${Math.round(c.durationSec)}s)` : ''}`
    if (stores.netease) {
      links.netease = `https://music.163.com/song?id=${stores.netease.id}`
      console.error(`网易云音乐：${describe(stores.netease)}`)
    } else if (!links.netease) console.error('网易云音乐：没有对得上的，不加')
    if (stores.qq) {
      links.qq = `https://y.qq.com/n/ryqq/songDetail/${stores.qq.id}`
      console.error(`QQ 音乐：${describe(stores.qq)}`)
    } else if (!links.qq) console.error('QQ 音乐：没有对得上的，不加')
  }

  if (!coverUrl) coverUrl = await promptText('封面图片路径或 URL (cover)')
  if (!coverUrl) throw new Error('cover is required')

  let coverBuf: Buffer
  if (/^https?:\/\//.test(coverUrl)) {
    const res = await fetch(coverUrl, {
      headers: { 'User-Agent': DESKTOP_UA },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`Failed to download cover ${coverUrl}: ${res.status}`)
    coverBuf = Buffer.from(await res.arrayBuffer())
  } else {
    coverBuf = readFileSync(resolve(coverUrl))
  }

  const key = buildMusicKey(title, coverBuf)
  const uploaded = await uploadImageBuffer(coverBuf, { key, dryRun: opts.dryRun, square: true })

  const track = validateMusic({
    title,
    artist,
    ...(album ? { album } : {}),
    cover: { key: uploaded.key, w: uploaded.w },
    source,
    ...(apple_id ? { apple_id } : {}),
    ...(preview && links.apple ? { preview } : {}),
    links,
  })

  console.error(
    `${opts.dryRun ? '[dry-run] ' : ''}cover: ${uploaded.key} (${uploaded.w}x${uploaded.h})`,
  )
  console.log('')
  console.log(formatMusicYaml(track, opts.post))
}

if (import.meta.main) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  })
}
