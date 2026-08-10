// 서버측 MCP — 외부 MCP 클라이언트(Claude Code 등)가 붙는 쪽.
// WebMCP 와 같은 상태(state.js)를 조작하므로, 여기서 바꾸면 열려 있는 브라우저가 SSE 로 따라온다.
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { GAMES } from './shop.js'
import { apply } from './state.js'

const ids = GAMES.map(g => g.id)
const SORTS = ['newest', 'oldest', 'price_asc', 'price_desc', 'title']
// 빈 문자열도 받는다 — 넘기지 않으면 기존 값이 유지되므로, 이게 유일한 "조건 해제" 수단이다.
const DATE = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'YYYY-MM-DD 형식이거나 빈 문자열이어야 합니다')

const text = (s, isError = false) => ({ content: [{ type: 'text', text: s }], isError })

// MCP 스펙 "Servers MUST: Rate limit tool invocations".
// ponytail: 프로세스 전역 슬라이딩 윈도 1개 — 사용자 구분이 없으니 이걸로 충분하다.
// 폭주하는 에이전트 루프를 막는 게 목적이고, 사용자별 제한이 필요해지면 키를 세션으로 바꾼다.
const RATE = { max: 60, windowMs: 10_000, hits: [] }
function overLimit() {
  const now = Date.now()
  RATE.hits = RATE.hits.filter(t => now - t < RATE.windowMs)
  if (RATE.hits.length >= RATE.max) return true
  RATE.hits.push(now)
  return false
}

/**
 * 모든 툴의 공통 경로.
 * 재고 초과·빈 장바구니 같은 비즈니스 오류는 isError:true 로 돌려준다 (스펙: Tool Execution Errors).
 * 없는 툴·스키마 위반은 SDK 가 JSON-RPC 오류로 처리한다 (스펙: Protocol Errors).
 */
const call = (action, args) => overLimit()
  ? text(`요청이 너무 잦습니다 (${RATE.max}회/${RATE.windowMs / 1000}초). 잠시 후 다시 시도하세요.`, true)
  : (r => text(r.text, !r.ok))(apply(action, args, 'mcp'))

// 스펙의 4가지 힌트를 명시한다. 클라이언트가 확인 프롬프트 수준을 정하는 근거가 된다.
const READ  = { readOnlyHint: true,  destructiveHint: false, idempotentHint: true,  openWorldHint: false }
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: true,  openWorldHint: false }
const PAY   = { readOnlyHint: false, destructiveHint: true,  idempotentHint: false, openWorldHint: false }

function build() {
  const mcp = new McpServer({ name: 'gempack-shop', version: '1.0.0' })

  mcp.registerTool('list_games', {
    title: '게임팩 목록',
    description: '판매 중인 게임팩 전체를 id·제목·발매일·가격·재고·장르와 함께 반환한다. set_cart_item 에 넘길 gameId 를 확인할 때 먼저 호출한다.',
    annotations: READ,
    inputSchema: {},
  }, async () => call('list_games', {}))

  mcp.registerTool('search_games', {
    title: '게임팩 검색',
    description: '이름 부분일치와 발매일 범위로 걸러 정렬한다. 넘기지 않은 조건은 기존 값을 유지한다. 결과는 열려 있는 브라우저 화면에도 즉시 반영된다.',
    annotations: WRITE,
    inputSchema: {
      name: z.string().optional().describe('게임 제목 부분 일치 검색어(한국어). 빈 문자열이면 조건 해제.'),
      after: DATE.optional().describe('이 날짜 이후(포함)에 발매된 게임만. 빈 문자열이면 조건 해제.'),
      before: DATE.optional().describe('이 날짜 이전(포함)에 발매된 게임만. 빈 문자열이면 조건 해제.'),
      sort: z.enum(SORTS).optional().describe('newest=최신순, oldest=오래된순, price_asc=가격 낮은순, price_desc=가격 높은순, title=이름순'),
    },
  }, async args => call('search', args))

  mcp.registerTool('view_cart', {
    title: '장바구니 보기',
    description: '현재 장바구니 항목과 합계를 반환한다.',
    annotations: READ,
    inputSchema: {},
  }, async () => call('view_cart', {}))

  mcp.registerTool('set_cart_item', {
    title: '장바구니 수량 지정',
    description: '장바구니의 특정 게임팩 수량을 지정한다. 담기·수량 변경·제거를 모두 처리하며 qty 0 은 제거를 뜻한다. 재고를 넘기면 거절되고 장바구니는 변하지 않는다.',
    annotations: WRITE,
    inputSchema: {
      gameId: z.enum(ids).describe('게임팩 id. list_games 가 반환하는 값.'),
      qty: z.number().int().min(0).max(99).describe('담을 수량. 0 이면 제거.'),
    },
  }, async args => call('set_cart_item', args))

  mcp.registerTool('checkout', {
    title: '데모 결제',
    description: '장바구니를 데모 결제한다. 실제 결제는 일어나지 않고 가짜 주문번호만 발급된다. 카드번호는 받지 않는다.',
    annotations: PAY,
    inputSchema: {
      buyer: z.string().min(1).describe('주문자 이름.'),
      address: z.string().min(1).describe('배송받을 주소.'),
      method: z.enum(['card', 'transfer', 'point']).optional().describe('결제수단. 기본 card.'),
    },
  }, async args => call('checkout', args))

  return mcp
}

/**
 * POST /mcp 한 건을 처리한다. 스테이트리스 — 요청마다 서버·트랜스포트를 새로 만든다.
 * 쇼핑 상태는 state.js 모듈 스코프에 있으므로 요청 간에 그대로 유지된다.
 */
export async function handleMcp(req, res, body, { allowedHosts, allowedOrigins }) {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    // 스펙: "Servers MUST validate the Origin header ... to prevent DNS rebinding attacks".
    // SDK 는 Host 는 없으면 거부하고, Origin 은 있을 때만 검사한다
    // (그래서 Origin 을 안 보내는 MCP 클라이언트도 정상 연결된다).
    enableDnsRebindingProtection: true,
    allowedHosts,
    allowedOrigins,
  })
  const server = build()
  res.on('close', () => { transport.close(); server.close() })
  await server.connect(transport)
  await transport.handleRequest(req, res, body)
}
