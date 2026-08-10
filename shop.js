// 게임팩 카탈로그 + 순수 로직. 브라우저와 test.js가 공유한다.
// ponytail: 메모리 전용, 새로고침하면 장바구니 초기화. 영속성 필요해지면 localStorage 한 줄.

export const GAMES = [
  { id: 'zelda-totk',              title: '젤다의 전설 티어스 오브 더 킹덤',   released: '2023-05-12', price: 64800, genre: '액션 어드벤처', stock: 12, cover: 'covers/zelda-totk.jpg' },
  { id: 'zelda-botw',              title: '젤다의 전설 브레스 오브 더 와일드', released: '2017-03-03', price: 64800, genre: '액션 어드벤처', stock:  8, cover: 'covers/zelda-botw.jpg' },
  { id: 'mario-odyssey',           title: '슈퍼 마리오 오디세이',              released: '2017-10-27', price: 64800, genre: '3D 플랫포머',   stock: 15, cover: 'covers/mario-odyssey.jpg' },
  { id: 'mario-kart-8dx',          title: '마리오 카트 8 디럭스',              released: '2017-04-28', price: 64800, genre: '레이싱',        stock: 20, cover: 'covers/mario-kart-8dx.jpg' },
  { id: 'splatoon-3',              title: '스플래툰 3',                        released: '2022-09-09', price: 64800, genre: '슈터',          stock: 10, cover: 'covers/splatoon-3.jpg' },
  { id: 'acnh',                    title: '모여봐요 동물의 숲',                released: '2020-03-20', price: 64800, genre: '시뮬레이션',    stock:  0, cover: 'covers/acnh.jpg' },
  { id: 'smash-ultimate',          title: '대난투 스매시브라더스 얼티메이트',  released: '2018-12-07', price: 64800, genre: '대전 격투',     stock:  7, cover: 'covers/smash-ultimate.jpg' },
  { id: 'pokemon-scarlet',         title: '포켓몬스터 스칼렛',                 released: '2022-11-18', price: 64800, genre: 'RPG',           stock:  9, cover: 'covers/pokemon-scarlet.png' },
  { id: 'pokemon-sword',           title: '포켓몬스터 소드',                   released: '2019-11-15', price: 64800, genre: 'RPG',           stock:  4, cover: 'covers/pokemon-sword.jpg' },
  { id: 'metroid-dread',           title: '메트로이드 드레드',                 released: '2021-10-08', price: 64800, genre: '액션',          stock:  5, cover: 'covers/metroid-dread.png' },
  { id: 'mario-wonder',            title: '슈퍼 마리오브라더스 원더',          released: '2023-10-20', price: 64800, genre: '2D 플랫포머',   stock: 14, cover: 'covers/mario-wonder.png' },
  { id: 'luigis-mansion-3',        title: '루이지 맨션 3',                     released: '2019-10-31', price: 64800, genre: '어드벤처',      stock:  3, cover: 'covers/luigis-mansion-3.jpg' },
  { id: 'fe-three-houses',         title: '파이어 엠블렘 풍화설월',            released: '2019-07-26', price: 64800, genre: 'SRPG',          stock:  2, cover: 'covers/fe-three-houses.jpg' },
  { id: 'xenoblade-3',             title: '제노블레이드 크로니클스 3',         released: '2022-07-29', price: 71800, genre: 'RPG',           stock:  6, cover: 'covers/xenoblade-3.png' },
  { id: 'kirby-forgotten-land',    title: '별의 커비 디스커버리',              released: '2022-03-25', price: 64800, genre: '액션',          stock: 11, cover: 'covers/kirby-forgotten-land.jpg' },
  { id: 'pikmin-4',                title: '피크민 4',                          released: '2023-07-21', price: 64800, genre: '전략',          stock:  8, cover: 'covers/pikmin-4.jpg' },
  { id: 'peach-showtime',          title: '피치 공주 쇼타임!',                 released: '2024-03-22', price: 64800, genre: '액션',          stock: 13, cover: 'covers/peach-showtime.png' },
  { id: 'mario-luigi-brothership', title: '마리오 & 루이지 RPG 브라더십',      released: '2024-11-07', price: 64800, genre: 'RPG',           stock:  9, cover: 'covers/mario-luigi-brothership.jpg' },
]

const COMPARE = {
  newest:     (a, b) => b.released.localeCompare(a.released),
  oldest:     (a, b) => a.released.localeCompare(b.released),
  price_asc:  (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  title:      (a, b) => a.title.localeCompare(b.title, 'ko'),
}

export const SORTS = {
  newest: '최신순', oldest: '오래된순',
  price_asc: '가격 낮은순', price_desc: '가격 높은순', title: '이름순',
}

/** 이름 부분일치 + 발매일 범위(ISO 문자열 사전순 비교로 충분)로 걸러 정렬. */
export function filterSort({ name = '', after = '', before = '', sort = 'newest' } = {}, games = GAMES) {
  const q = name.trim().toLowerCase()
  return games
    .filter(g =>
      (!q || g.title.toLowerCase().includes(q)) &&
      (!after || g.released >= after) &&
      (!before || g.released <= before))
    .sort(COMPARE[sort] ?? COMPARE.newest)
}

export const findGame = (id, games = GAMES) => games.find(g => g.id === id)

/** cart: { [id]: qty } → [{ game, qty, subtotal }] */
export function cartLines(cart, games = GAMES) {
  return Object.entries(cart)
    .map(([id, qty]) => ({ game: findGame(id, games), qty }))
    .filter(l => l.game && l.qty > 0)
    .map(l => ({ ...l, subtotal: l.game.price * l.qty }))
}

export const cartTotal = (cart, games = GAMES) =>
  cartLines(cart, games).reduce((sum, l) => sum + l.subtotal, 0)

/**
 * 수량 지정(0이면 제거). 재고를 넘기면 거절한다 — 담기/제거/수량변경이 이 함수 하나로 끝난다.
 * 반환: { ok, cart, message }  (cart는 새 객체)
 */
export function setCartItem(cart, id, qty, games = GAMES) {
  const game = findGame(id, games)
  if (!game) return { ok: false, cart, message: `없는 상품입니다: ${id}` }
  if (!Number.isInteger(qty) || qty < 0) return { ok: false, cart, message: '수량은 0 이상 정수여야 합니다.' }
  if (qty > game.stock) return { ok: false, cart, message: `${game.title} 재고는 ${game.stock}개입니다.` }

  const next = { ...cart }
  if (qty === 0) delete next[id]
  else next[id] = qty
  return {
    ok: true,
    cart: next,
    message: qty === 0 ? `${game.title} 삭제` : `${game.title} × ${qty}`,
  }
}

/** 데모 결제. 실제 PG 없음 — 카드번호도 받지 않는다. */
export function checkout(cart, { buyer, address, method }, now, games = GAMES) {
  const lines = cartLines(cart, games)
  if (!lines.length) return { ok: false, message: '장바구니가 비어 있습니다.' }
  if (!buyer?.trim()) return { ok: false, message: '주문자 이름을 입력하세요.' }
  if (!address?.trim()) return { ok: false, message: '배송지를 입력하세요.' }

  return {
    ok: true,
    order: {
      no: 'NS-' + now.toString(36).toUpperCase().slice(-8),
      buyer: buyer.trim(), address: address.trim(), method,
      lines, total: cartTotal(cart, games),
    },
  }
}

export const won = n => n.toLocaleString('ko-KR') + '원'
