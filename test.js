// node test.js — shop.js 의 필터/정렬/장바구니/결제 로직 검증
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { GAMES, filterSort, setCartItem, cartTotal, cartLines, checkout, findGame, won } from './shop.js'

// --- 검색 ---
assert.equal(filterSort({ name: '젤다' }).length, 2)
assert.equal(filterSort({ name: 'ZELDA' }).length, 0, '제목은 한국어라 영어 검색어는 안 맞아야 한다')
assert.equal(filterSort({ name: '   마리오  ' }).length, 4, '앞뒤 공백은 무시')
assert.equal(filterSort({}).length, GAMES.length, '빈 조건은 전체')

// --- 발매일 범위 (경계 포함) ---
assert.equal(filterSort({ after: '2023-01-01' }).length, 5)
assert.ok(filterSort({ after: '2023-05-12', before: '2023-05-12' }).some(g => g.id === 'zelda-totk'),
  '발매일 당일은 after/before 양쪽에 포함')
assert.equal(filterSort({ after: '2030-01-01' }).length, 0)

// --- 정렬 ---
assert.equal(filterSort({ sort: 'newest' })[0].id, 'mario-luigi-brothership')
assert.equal(filterSort({ sort: 'oldest' })[0].id, 'zelda-botw')
assert.equal(filterSort({ sort: 'price_desc' })[0].id, 'xenoblade-3', '유일한 71800원 상품')
assert.ok(filterSort({ sort: 'price_asc' })[0].price <= filterSort({ sort: 'price_desc' })[0].price)
assert.equal(filterSort({ sort: '없는정렬' })[0].id, filterSort({ sort: 'newest' })[0].id, '알 수 없는 정렬은 최신순')

// --- 장바구니: 담기 / 수량변경 / 제거 ---
let cart = {}
cart = setCartItem(cart, 'splatoon-3', 2).cart
assert.equal(cartTotal(cart), 64800 * 2)

cart = setCartItem(cart, 'xenoblade-3', 1).cart
assert.equal(cartTotal(cart), 64800 * 2 + 71800)
assert.equal(cartLines(cart).length, 2)

cart = setCartItem(cart, 'splatoon-3', 1).cart   // 수량 변경
assert.equal(cartTotal(cart), 64800 + 71800)

cart = setCartItem(cart, 'splatoon-3', 0).cart   // 0 = 제거
assert.equal(cartLines(cart).length, 1)
assert.equal('splatoon-3' in cart, false, '제거는 키를 지운다')

// --- 장바구니 거절 케이스 (원본 불변) ---
const before = { ...cart }
for (const [id, qty, why] of [
  ['없는-게임', 1, '없는 상품'],
  ['acnh', 1, '품절(재고 0)'],
  ['fe-three-houses', 3, '재고 2 초과'],
  ['pikmin-4', -1, '음수'],
  ['pikmin-4', 1.5, '정수 아님'],
]) {
  const r = setCartItem(cart, id, qty)
  assert.equal(r.ok, false, `거절해야 함: ${why}`)
  assert.deepEqual(r.cart, before, `거절 시 장바구니 불변: ${why}`)
}
assert.equal(setCartItem(cart, 'fe-three-houses', 2).ok, true, '재고와 같은 수량은 허용')

// --- 결제 ---
assert.equal(checkout({}, { buyer: '김', address: '서울' }, 1).ok, false, '빈 장바구니는 결제 불가')
assert.equal(checkout(cart, { buyer: '  ', address: '서울' }, 1).ok, false, '이름 공백은 결제 불가')
assert.equal(checkout(cart, { buyer: '김', address: '' }, 1).ok, false, '배송지 없으면 결제 불가')

const paid = checkout(cart, { buyer: ' 김겜팩 ', address: '서울시 어딘가', method: 'card' }, 1754800000000)
assert.equal(paid.ok, true)
assert.equal(paid.order.buyer, '김겜팩', '이름 트림')
assert.equal(paid.order.total, cartTotal(cart))
assert.match(paid.order.no, /^NS-[0-9A-Z]{8}$/)
assert.equal(paid.order.lines.length, cartLines(cart).length)

// --- 데이터 무결성 ---
assert.equal(new Set(GAMES.map(g => g.id)).size, GAMES.length, 'id 중복 없음')
for (const g of GAMES) {
  assert.match(g.released, /^\d{4}-\d{2}-\d{2}$/, `${g.id} 발매일 형식`)
  assert.ok(Number.isInteger(g.price) && g.price > 0, `${g.id} 가격은 양의 정수(원)`)
  assert.ok(Number.isInteger(g.stock) && g.stock >= 0, `${g.id} 재고`)
  assert.equal(findGame(g.id), g)
  assert.ok(existsSync(new URL(g.cover, import.meta.url)), `${g.id} 커버 파일 없음: ${g.cover}`)
}

// ─────────────────────────────────────────────────────────────
// README 의 테스트 시나리오 3개 — 기대값이 문서와 어긋나면 여기서 깨진다
// (브라우저 없이 로직만 검증. WebMCP 툴 호출 자체는 DevTools > Application > WebMCP 로 확인)
// ─────────────────────────────────────────────────────────────
console.log('\n시나리오 1 — 2023-01-01 이후, 오래된순')
{
  const r = filterSort({ after: '2023-01-01', sort: 'oldest' })
  assert.deepEqual(r.map(g => g.id), [
    'zelda-totk', 'pikmin-4', 'mario-wonder', 'peach-showtime', 'mario-luigi-brothership',
  ], '순서까지 일치해야 한다')
  r.forEach((g, i) => console.log(`  ${i + 1}. ${g.released}  ${g.title}`))
}

console.log('\n시나리오 2 — 피크민4 ×2 + 스플래툰3 ×1')
let cart2 = {}
{
  cart2 = setCartItem(cart2, 'pikmin-4', 2).cart
  cart2 = setCartItem(cart2, 'splatoon-3', 1).cart
  assert.equal(cartTotal(cart2), 194_400)
  cartLines(cart2).forEach(l => console.log(`  ${l.game.id} × ${l.qty} = ${won(l.subtotal)}`))
  console.log(`  합계 ${won(cartTotal(cart2))}`)
}

console.log('\n시나리오 3 — 풍화설월 ×5 거절 → 제노블레이드3 ×1 → 결제 (빈 장바구니 기준)')
{
  const bad = setCartItem({}, 'fe-three-houses', 5)
  assert.equal(bad.ok, false)
  assert.equal(bad.message, '파이어 엠블렘 풍화설월 재고는 2개입니다.')
  console.log(`  거절: ${bad.message}`)

  const cart3 = setCartItem({}, 'xenoblade-3', 1).cart
  const paid = checkout(cart3, { buyer: '홍길동', address: '서울시 강남구 테헤란로 1', method: 'card' }, 1754800000000)
  assert.equal(paid.ok, true)
  assert.equal(paid.order.total, 71_800, 'README: 빈 장바구니에서 시작하면 71,800원')
  console.log(`  주문 ${paid.order.no}  ${won(paid.order.total)}`)

  // 시나리오 2 에 이어서 하면 누적된다 — README 각주와 일치해야 함
  const carry = checkout(setCartItem(cart2, 'xenoblade-3', 1).cart,
    { buyer: '홍길동', address: '서울', method: 'card' }, 1754800000000)
  assert.equal(carry.order.total, 266_200, 'README 각주: 시나리오 2 직후 이어서 하면 266,200원')
  console.log(`  (시나리오 2 에 이어서 하면 ${won(carry.order.total)})`)
}

console.log('\n추가 — 품절 상품')
{
  const r = setCartItem({}, 'acnh', 1)
  assert.equal(r.ok, false)
  assert.equal(r.message, '모여봐요 동물의 숲 재고는 0개입니다.')
  console.log(`  거절: ${r.message}`)
}

// ─────────────────────────────────────────────────────────────
// 서버 상태 — 세 경로(브라우저/WebMCP/MCP)가 공유하는 유일한 진입점
// ─────────────────────────────────────────────────────────────
console.log('\n서버 상태 (state.js)')
{
  const { apply, snapshot, subscribe } = await import('./state.js')

  const seen = []
  const off = subscribe(s => seen.push(s))

  // 읽기 전용은 브로드캐스트하지 않는다
  assert.equal(apply('list_games', {}, 'mcp').ok, true)
  assert.equal(seen.length, 0, '읽기 전용은 구독자에게 안 보낸다')

  // MCP 변경 → touched 채워짐
  const s1 = apply('search', { after: '2023-01-01', sort: 'oldest' }, 'mcp')
  assert.equal(s1.ok, true)
  assert.deepEqual(seen.at(-1).touched, ['filters', 'list'])
  assert.equal(seen.at(-1).games.length, 5)
  assert.match(seen.at(-1).note, /^MCP: /)
  console.log(`  search(mcp) → touched ${JSON.stringify(seen.at(-1).touched)}, ${seen.at(-1).games.length}건`)

  // 사람 변경 → touched 비어야 함 (하이라이트 없음)
  apply('search', { name: '', after: '', before: '', sort: 'newest' }, 'human')
  assert.deepEqual(seen.at(-1).touched, [], '사람 조작은 하이라이트하지 않는다')
  assert.equal(seen.at(-1).note, '')

  // WebMCP 폼 제출도 하이라이트 없음 (:tool-form-active 가 이미 표시했으므로)
  apply('set_cart_item', { gameId: 'pikmin-4', qty: 2 }, 'webmcp')
  assert.deepEqual(seen.at(-1).touched, [])
  assert.equal(seen.at(-1).total, 129_600)

  // MCP 로 담기 → 카드 단위 하이라이트까지
  apply('set_cart_item', { gameId: 'splatoon-3', qty: 1 }, 'mcp')
  assert.deepEqual(seen.at(-1).touched, ['cart', 'game-splatoon-3'])
  assert.equal(seen.at(-1).total, 194_400)
  console.log(`  set_cart_item(mcp) → 합계 ${won(seen.at(-1).total)}`)

  // 거절은 상태를 바꾸지 않는다
  const before = seen.length
  const bad = apply('set_cart_item', { gameId: 'fe-three-houses', qty: 5 }, 'mcp')
  assert.equal(bad.ok, false)
  assert.match(bad.text, /재고는 2개입니다/)
  assert.equal(seen.length, before + 1, '거절도 스냅샷은 보내지만')
  assert.deepEqual(seen.at(-1).touched, [], '거절은 하이라이트 대상이 없다')
  assert.equal(seen.at(-1).total, 194_400, '거절 후 합계 불변')
  console.log(`  거절: ${bad.text.split('\n')[0]}`)

  // 결제 → 장바구니 비워지고 order 채워짐
  const paid = apply('checkout', { buyer: '홍길동', address: '서울', method: 'card' }, 'mcp')
  assert.equal(paid.ok, true)
  assert.deepEqual(seen.at(-1).touched, ['cart', 'order'])
  assert.equal(seen.at(-1).total, 0, '결제 후 장바구니 비움')
  assert.match(seen.at(-1).order.no, /^NS-[0-9A-Z]{8}$/)
  assert.equal(seen.at(-1).order.total, 194_400)
  console.log(`  checkout(mcp) → ${seen.at(-1).order.no} / ${won(seen.at(-1).order.total)}`)

  // 빈 장바구니 결제 거절
  assert.equal(apply('checkout', { buyer: '홍', address: '서울' }, 'mcp').ok, false)

  // 없는 동작
  assert.equal(apply('없는동작', {}, 'mcp').ok, false)

  // 스냅샷 기본값
  assert.deepEqual(snapshot().touched, [])
  off()
}

console.log('\n✅ 전부 통과')
