// 서버가 들고 있는 유일한 상태. 브라우저 / WebMCP 폼 / 서버측 MCP 세 경로가 이걸 공유한다.
// ponytail: 프로세스 메모리 전용 + 전역 1개. 재시작하면 초기화되고 사용자 구분이 없다.
// 다중 사용자가 필요해지면 세션 쿠키 → Map<sessionId, state> 로 바꾼다.
import { GAMES, filterSort, cartLines, cartTotal, setCartItem, checkout, won } from './shop.js'

const state = {
  filters: { name: '', after: '', before: '', sort: 'newest' },
  cart: {},     // { [id]: qty }
  order: null,
}

const listeners = new Set()
export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** 브라우저가 그대로 렌더할 수 있는 형태. 필터·정렬 계산은 서버가 한다. */
export function snapshot({ touched = [], note = '' } = {}) {
  return {
    filters: state.filters,
    games: filterSort(state.filters),
    lines: cartLines(state.cart).map(l => ({
      id: l.game.id, title: l.game.title, cover: l.game.cover,
      price: l.game.price, qty: l.qty, subtotal: l.subtotal,
    })),
    total: cartTotal(state.cart),
    order: state.order,
    touched, note,
  }
}

const ACTIONS = {
  /** 검색·발매일 범위·정렬. 넘기지 않은 필드는 기존 값을 유지한다. */
  search(args = {}) {
    const f = state.filters
    state.filters = {
      name:   args.name   ?? f.name,
      after:  args.after  ?? f.after,
      before: args.before ?? f.before,
      sort:   args.sort   ?? f.sort,
    }
    const games = filterSort(state.filters)
    return {
      ok: true,
      touched: ['filters', 'list'],
      note: `검색 ${games.length}건`,
      text: `${games.length}개 검색됨 (정렬: ${state.filters.sort})\n` +
        games.map(g => `- ${g.id} | ${g.title} | ${g.released} | ${won(g.price)} | 재고 ${g.stock}`).join('\n'),
    }
  },

  /** 수량 지정. 0 이면 제거. 재고 초과·없는 상품은 거절하고 상태를 건드리지 않는다. */
  set_cart_item({ gameId, qty } = {}) {
    const r = setCartItem(state.cart, gameId, Number(qty))
    if (!r.ok) return { ok: false, touched: [], note: '', text: `실패: ${r.message}` }
    state.cart = r.cart
    return {
      ok: true,
      touched: ['cart', `game-${gameId}`],
      note: r.message,
      text: `적용: ${r.message}\n장바구니 합계 ${won(cartTotal(state.cart))}`,
    }
  },

  checkout(args = {}) {
    const r = checkout(state.cart, args, Date.now())
    if (!r.ok) return { ok: false, touched: [], note: '', text: `결제 실패: ${r.message}` }
    state.order = {
      no: r.order.no, buyer: r.order.buyer, address: r.order.address, method: r.order.method,
      lines: r.order.lines.map(l => ({ title: l.game.title, qty: l.qty })),
      total: r.order.total,
    }
    state.cart = {}
    return {
      ok: true,
      touched: ['cart', 'order'],
      note: `주문 ${r.order.no}`,
      text: `데모 결제 완료. 주문번호 ${r.order.no}, 결제금액 ${won(r.order.total)}, ${r.order.lines.length}종.`,
    }
  },

  // ---- 읽기 전용 (상태를 바꾸지 않으므로 브로드캐스트도 하이라이트도 없음) ----
  list_games() {
    return {
      ok: true, readOnly: true,
      text: GAMES.map(g =>
        `${g.id} | ${g.title} | ${g.released} | ${won(g.price)} | 재고 ${g.stock} | ${g.genre}`).join('\n'),
    }
  },

  view_cart() {
    const lines = cartLines(state.cart)
    return {
      ok: true, readOnly: true,
      text: lines.length
        ? lines.map(l => `${l.game.id} × ${l.qty} = ${won(l.subtotal)}`).join('\n') +
          `\n합계 ${won(cartTotal(state.cart))}`
        : '장바구니가 비어 있습니다.',
    }
  },
}

export const ACTION_NAMES = Object.keys(ACTIONS)

/**
 * 유일한 변경 진입점. by 로 출처를 구분한다.
 *   'human'  — 사람이 UI 조작 → 하이라이트 없음
 *   'webmcp' — 페이지 내 에이전트가 채운 폼 제출 → :tool-form-active 가 이미 표시했으므로 하이라이트 없음
 *   'mcp'    — 외부 MCP 클라이언트 → 연결된 모든 브라우저에 하이라이트 브로드캐스트
 */
export function apply(action, args, by = 'human') {
  const run = ACTIONS[action]
  if (!run) return { ok: false, text: `없는 동작: ${action}` }

  const r = run(args ?? {})
  if (!r.readOnly) {
    const highlight = by === 'mcp' ? (r.touched ?? []) : []
    const snap = snapshot({
      touched: highlight,
      note: highlight.length ? `MCP: ${r.note}` : '',
    })
    for (const fn of listeners) fn(snap)
  }
  return r
}
