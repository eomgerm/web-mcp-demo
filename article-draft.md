<!-- ─────────────────────────────────────────────────────────────
  벨로그 발행 방법

  1. 이 파일 전체를 복사해 벨로그 마크다운 에디터에 붙여넣는다
     (맨 위 이 주석 블록은 붙여넣어도 렌더링되지 않으니 그냥 둬도 된다)
  2. 아래 5줄을 찾아 각각 그 자리에 이미지를 드래그해 올린다.
     드래그하면 벨로그가 ![](https://velog.velcdn.com/...) 을 끼워 넣으니
     원래 ./screenshots/... 로 되어 있는 줄은 지운다.

     ① ./screenshots/01-shop.png            겜팩샵 첫 화면        ← 썸네일로도 지정
     ② ./screenshots/02-architecture.png    아키텍처 다이어그램
     ③ ./screenshots/03-html-to-schema.png  HTML → JSON Schema
     ④ ./screenshots/04-webmcp-pending-form.png  멈춘 결제 폼
     ⑤ ./screenshots/05-mcp-sync.png        외부 MCP 호출 동기화

     파일 위치: web-mcp-demo/screenshots/

  3. 제목: [SSAF{IT}] <form> 태그 하나로 AI 툴 만들기 — WebMCP 직접 써본 후기
     태그 추천: WebMCP, MCP, AI에이전트, 프론트엔드, 웹표준
───────────────────────────────────────────────────────────── -->

# [SSAF{IT}] `<form>` 태그 하나로 AI 툴 만들기 — WebMCP 직접 써본 후기

안녕하세요! 요즘 Claude Code나 Cursor 같은 AI 에이전트, 다들 한 번씩은 써보고 계실 텐데요.

코드는 곧잘 짜주는데, **웹사이트를 대신 써달라**고 하면 갑자기 답답해지는 경험 해보신 적 있으신가요? "이 쇼핑몰에서 5만 원 이하 상품 찾아서 장바구니에 담아줘" 같은 걸 시켜보면, AI가 화면을 스크린샷으로 찍고 버튼 좌표를 계산하고, 엉뚱한 곳을 클릭하다가 결국 "죄송합니다, 다시 시도하겠습니다"를 반복하죠.

> 사람은 저 버튼이 '장바구니 담기'인 걸 0.1초 만에 아는데, AI는 왜 이렇게 헤맬까요?

> 애초에 웹페이지가 AI한테 "나는 이런 걸 할 수 있어"라고 먼저 알려주면 안 되나요?

이 질문의 답으로 나온 게 바로 **WebMCP**입니다. 구글이 크롬에 실험적으로 넣어두고 W3C에서 표준화를 논의 중인 웹 API인데요. 개념만 읽으면 감이 잘 안 와서 저는 아예 게임팩 쇼핑몰을 하나 만들어서 **AI한테 쇼핑을 시켜봤습니다.**

오늘은 WebMCP가 뭔지, 그리고 직접 만들어보니 어땠는지를 정리해보려고 합니다.

---

# 지금 AI는 웹을 이렇게 씁니다

WebMCP 얘기를 하기 전에, 지금까지 AI가 웹을 조작하던 방식부터 짚고 갈게요. 크게 세 가지입니다.

## 1. 화면을 보고 클릭한다

Claude의 Computer Use나 OpenAI의 Operator가 쓰는 방식입니다. 스크린샷을 찍어서 "이건 버튼처럼 생겼네" 하고 추론한 다음 마우스 좌표를 찍어 클릭합니다.

사람이 하는 것과 똑같으니 **어떤 사이트에서든 동작한다**는 게 최대 장점인데요. 대신 느리고 토큰을 엄청나게 먹고, 화면이 조금만 바뀌어도 틀립니다. 스크롤 위치 하나 어긋나면 전혀 다른 버튼을 누르고요.

## 2. HTML을 긁는다

브라우저 자동화 도구(Playwright, Puppeteer)로 DOM을 읽어서 셀렉터로 요소를 찾아 조작하는 방식입니다. 좌표보다는 훨씬 정확합니다.

문제는 **개발자가 AI를 생각하고 만든 HTML이 아니라는 것**이죠. `<div class="css-1x2y3z">` 같은 걸 보고 이게 결제 버튼인지 배너인지 알아내야 합니다. 프론트엔드 배포 한 번이면 셀렉터가 전부 깨지고요.

## 3. API를 부른다

가장 정확한 방법입니다. 서비스가 API를 열어두면 AI는 문서를 읽고 정확한 요청을 보내면 되니까요. 여기서 등장하는 게 MCP입니다.

---

# 잠깐, MCP가 뭔가요?

**MCP(Model Context Protocol)** 는 앤트로픽이 2024년에 공개한 개방형 프로토콜입니다. 한 줄로 요약하면 이렇습니다.

> AI 에이전트가 외부 도구를 쓰는 방식을 통일한 규약

예전에는 AI에게 GitHub을 연결하려면 GitHub 전용 연동 코드를, 슬랙을 연결하려면 슬랙 전용 코드를 각각 짜야 했습니다. n개의 AI와 m개의 서비스가 있으면 n×m개의 연결이 필요했던 거죠.

MCP는 여기에 **USB-C 같은 표준 포트**를 하나 만들었습니다. 서비스 쪽에서 "MCP 서버"를 한 번 만들어두면, MCP를 지원하는 모든 AI 클라이언트가 그걸 꽂아서 쓸 수 있습니다. 실제로 Claude Code에 MCP 서버를 붙이는 건 이 정도로 간단합니다.

```bash
claude mcp add --transport http gempack-shop http://localhost:4173/mcp
```

MCP 서버는 세 가지를 노출하는데, 그중 제일 많이 쓰이는 게 **툴(Tool)** 입니다. 툴 하나는 이렇게 생겼습니다.

- **이름**: `search_games`
- **설명**: "게임팩을 이름과 발매일 범위로 검색한다"
- **입력 스키마**: `{ name: string, after: date, sort: enum }` 형태의 JSON Schema

AI는 이 설명과 스키마를 읽고 "아, 검색하려면 이 툴을 이런 인자로 부르면 되겠구나" 하고 판단합니다. 좌표 계산도, DOM 파싱도 필요 없습니다.

여기까지가 지금의 MCP인데요. **한 가지 빠진 게 있습니다.** MCP 서버는 보통 백엔드에 있습니다. 프론트엔드만 있는 서비스는요? 이미 로그인된 내 브라우저 세션은요? 화면에 지금 뭐가 떠 있는지는요?

---

# WebMCP: 웹페이지가 스스로 MCP 서버가 된다

WebMCP의 아이디어는 단순합니다.

> MCP 서버를 백엔드가 아니라 **웹페이지 자신**이 되게 하자.

페이지가 자바스크립트로 툴을 등록해두면, 브라우저에 붙은 AI 에이전트가 그 툴 목록을 보고 직접 호출합니다. 스크린샷도, 셀렉터도 필요 없습니다. 페이지가 먼저 "나는 검색, 장바구니 담기, 결제를 할 수 있어"라고 선언하는 거죠.

등록 방법은 두 가지입니다.

## 1. 자바스크립트로 등록하기 (명령형)

`document.modelContext.registerTool()` 을 부르면 끝입니다.

```js
document.modelContext.registerTool({
  name: 'list_games',
  title: '게임팩 목록',
  description: '판매 중인 게임팩 전체를 id·제목·가격·재고와 함께 반환한다.',
  annotations: { readOnlyHint: true },
  inputSchema: { type: 'object', properties: {} },
  execute: async () => (await getGames()).text,
})
```

`description`이 AI가 읽는 설명서고, `inputSchema`가 인자 명세, `execute`가 실제로 실행될 함수입니다. `readOnlyHint`는 "이 툴은 아무것도 바꾸지 않는다"는 힌트인데요. 에이전트가 안심하고 호출해도 되는지 판단하는 데 쓰입니다.

## 2. HTML 속성만으로 등록하기 (선언형)

여기가 개인적으로 제일 놀랐던 부분입니다. **자바스크립트를 한 줄도 안 쓰고** 이미 있는 `<form>`에 속성 몇 개만 달면 툴이 됩니다.

```html
<form toolname="search_games"
      tooldescription="게임팩을 이름·발매일 범위로 검색하고 정렬 순서를 지정한다.">

  <input type="search" name="name"
         toolparamdescription="게임 제목 부분 일치 검색어. 전체 목록을 보려면 비워 둔다.">

  <input type="date" name="after"
         toolparamdescription="이 날짜 이후(포함)에 발매된 게임만. YYYY-MM-DD.">

  <select name="sort"
          toolparamdescription="정렬 기준. newest=최신순, price_asc=가격 낮은순.">
    <option value="newest">최신순</option>
    <option value="price_asc">가격 낮은순</option>
  </select>

  <button type="submit">검색</button>
</form>
```

브라우저가 이 HTML을 읽고 **JSON Schema를 자동으로 합성**해줍니다. 변환 규칙이 꽤 자연스러운데요.

| HTML | JSON Schema |
| --- | --- |
| `name="sort"` | 프로퍼티 이름 |
| `toolparamdescription` | `description` |
| `type="date"` | `format: "date"` + 날짜 형식 안내문 자동 추가 |
| `<select>`의 `<option>` 값들 | `enum: [...]` + 라벨을 담은 `anyOf` |
| `min` / `max` / `step` | `minimum` / `maximum` / `multipleOf` |
| `required` | `required` 배열 |

`type="number"`에 `min="0" max="99"`를 걸어두면 AI가 100을 넣는 걸 브라우저가 알아서 막아줍니다. 접근성을 위해 시맨틱 HTML을 잘 써두면, 그게 그대로 **AI를 위한 명세**가 되는 구조인 거죠.

## 3. 이 툴은 누가 부를 수 있나

보안이 걱정되실 텐데요. 아무나 부를 수 있는 건 아닙니다. 스펙상 기본 노출 대상은 세 가지입니다.

- 문서 자기 자신
- 같은 트리의 **동일 출처** 문서
- **브라우저에 내장된** AI 에이전트

여기에 작성자가 `exposedTo` 로 명시적으로 허용한 교차 출처 iframe이 추가됩니다. 즉 **개발자가 열어준 만큼만** 열립니다.

---

# MCP와 WebMCP, 뭐가 다른가요?

둘 다 "AI에게 툴을 노출한다"는 점은 같습니다. 차이는 **어디서 실행되느냐**입니다.

| | 서버측 MCP | WebMCP |
| --- | --- | --- |
| 실행 위치 | 백엔드 프로세스 | 사용자의 브라우저 탭 |
| 인증 | 별도 API 키·OAuth 필요 | **이미 로그인된 세션 그대로** |
| 화면 상태 접근 | 불가 | 가능 (현재 필터, 스크롤, 장바구니) |
| 외부 클라이언트 연결 | 가능 | 표준 전송 계층 없음 |
| 백엔드 필요 여부 | 필수 | 프론트엔드만으로 가능 |

가장 큰 차이는 **인증**입니다. 서버측 MCP로 쇼핑몰을 붙이려면 API 키를 발급받고 토큰을 관리해야 하는데요. WebMCP는 사용자가 이미 로그인해둔 그 탭에서 실행되니까 그런 게 필요 없습니다. 사용자가 볼 수 있는 것만 AI도 볼 수 있고, 사용자가 할 수 있는 것만 AI도 할 수 있습니다. **권한 경계가 사용자 세션과 정확히 일치**하는 거죠.

반대로 WebMCP의 한계도 명확합니다. 스펙이 정의하지 않는 것이 **브라우저 밖 프로세스를 위한 전송 계층**입니다. 그래서 Claude Code 같은 외부 클라이언트는 페이지의 WebMCP 툴을 직접 부를 수 없습니다.

---

# 그래서 직접 만들어봤습니다 — 겜팩샵

개념만 봐서는 감이 안 와서 닌텐도 스위치 게임팩을 파는 쇼핑몰을 하나 만들었습니다. 빌드 없고 프레임워크 없이, HTML 한 장과 Node 서버 하나입니다.

같은 기능을 **WebMCP와 서버측 MCP 양쪽으로 동시에 구현**해서 나란히 비교해보는 게 목표였습니다. 코드는 전부 여기에 올려뒀습니다.

> 🎮 **[eomgerm/web-mcp-demo](https://github.com/eomgerm/web-mcp-demo)** — `npm install && npm start` 하면 바로 돌아갑니다

![겜팩샵 첫 화면](./screenshots/01-shop.png)

우측 상단 배지 두 개가 이 데모의 핵심입니다. `서버 연결됨`은 SSE가 붙었다는 뜻이고, `WebMCP 연결됨`은 이 페이지가 브라우저 에이전트에게 툴을 노출하고 있다는 뜻입니다.

## 1. 세 갈래 입력, 하나의 상태

![겜팩샵 아키텍처 — 세 갈래 입력이 state.js 한 곳으로 모이고 SSE로 브로드캐스트된다](./screenshots/02-architecture.png)

핵심은 **모든 변경이 `state.js` 한 곳을 지난다**는 겁니다. 사람이 버튼을 누르든, 브라우저 에이전트가 폼을 채우든, 외부 Claude Code가 툴을 호출하든 전부 같은 함수로 들어갑니다.

```js
apply(action, args, by)   // by: 'human' | 'webmcp' | 'mcp'
```

바뀐 상태는 SSE(Server-Sent Events)로 열려 있는 모든 브라우저에 밀어줍니다. 그래서 터미널에서 Claude Code로 장바구니에 게임을 담으면, **띄워둔 브라우저 화면이 즉시 따라옵니다.** 이게 처음 동작하는 걸 봤을 때가 이번 프로젝트에서 제일 짜릿했던 순간이었어요.

## 2. `<form>` 하나가 툴이 되는 순간

원래 쇼핑몰에 있던 검색 폼입니다. 사람이 쓰던 그 폼 그대로에 `toolname`과 `toolparamdescription`만 붙였습니다. **동작 코드는 한 줄도 추가하지 않았습니다.**

그랬더니 `document.modelContext.getTools()`가 이런 걸 돌려줍니다. 아래는 제가 손으로 다듬은 게 아니라 크롬이 실제로 뱉은 값 그대로입니다.

```json
{
  "name": "search_games",
  "description": "게임팩을 이름·발매일 범위로 검색하고 정렬 순서를 지정한다. …",
  "inputSchema": {
    "type": "object",
    "properties": {
      "name":  { "type": "string",
                 "description": "게임 제목 부분 일치 검색어(한국어). …" },
      "after": { "type": "string",
                 "format": "date",
                 "description": "이 날짜 이후(포함)에 발매된 게임만. YYYY-MM-DD.
                   (Dates MUST be provided in 'YYYY-MM-DD' format.)" },
      "sort":  { "type": "string",
                 "enum": ["newest", "oldest", "price_asc", "price_desc", "title"],
                 "anyOf": [{ "const": "newest", "title": "최신순" },
                           { "const": "oldest", "title": "오래된순" }, … ] }
    },
    "required": []
  }
}
```

![HTML 속성이 그대로 JSON Schema가 되는 과정](./screenshots/03-html-to-schema.png)

제가 JSON을 쓴 적이 없습니다. 브라우저가 HTML을 보고 만들어준 겁니다.

직접 뽑아보고 나서야 안 것도 두 가지 있는데요. `type="date"`를 쓰면 제가 적지도 않은 **날짜 형식 안내문이 설명 뒤에 자동으로 붙습니다.** 에이전트가 형식을 틀리지 말라고 브라우저가 챙겨주는 거죠. 그리고 `<option>`은 `enum`으로만 가는 게 아니라 **화면에 보이던 라벨까지 `anyOf`에 실려 갑니다.** `price_asc`라는 값과 "가격 낮은순"이라는 사람 말이 같이 전달되는 겁니다.

DevTools의 **Application → WebMCP** 패널을 열면 이 목록을 눈으로 보면서 파라미터를 직접 넣어 `Run tool`로 실행해볼 수도 있습니다. 에이전트를 붙이기 전에 여기서 먼저 확인하는 게 훨씬 빠릅니다.

## 3. 결제 버튼은 사람이 누릅니다

여기가 이 데모에서 제일 신경 쓴 부분인데요.

선언형 툴에는 `toolautosubmit`이라는 속성이 있습니다. 이걸 달면 에이전트가 폼을 채우고 제출까지 자동으로 합니다. 저는 이걸 **일부러 쓰지 않았습니다.**

에이전트가 `checkout` 툴을 호출하면 이렇게 됩니다.

1. 주문자 이름, 주소, 결제수단이 자동으로 채워진다
2. 폼 전체에 빨간 테두리가 생기고 "AI가 입력했습니다" 배지가 뜬다
3. **거기서 멈춘다**
4. 사람이 내용을 확인하고 결제 버튼을 누른다
5. 그 시점에 결과가 에이전트에게 돌아간다

![에이전트가 결제 폼을 채우고 사람 앞에서 멈춘 순간](./screenshots/04-webmcp-pending-form.png)

빨간 테두리와 배지, 그리고 은은하게 뛰고 있는 결제 버튼까지 전부 CSS입니다. 주문자와 배송지는 에이전트가 채웠고, 이 상태로 **가만히 멈춰서 사람을 기다립니다.**

5번이 가능한 이유는 `SubmitEvent.respondWith()` 덕분입니다.

```js
form.addEventListener('submit', e => {
  e.preventDefault()
  // e.agentInvoked → 이 제출이 에이전트가 시작한 툴 호출인가?
  if (e.agentInvoked) e.respondWith(doCheckout(...).then(r => r.text))
})
```

`e.agentInvoked`로 "사람이 누른 제출"과 "에이전트가 시작한 툴 호출"을 구분합니다. 후자일 때만 결과를 되돌려주고요.

**AI가 돈 쓰는 행동을 혼자 끝낼 수 없게 만드는 것**, 이게 설계 의도였습니다. 자동화의 편의와 사람의 최종 확인 사이에서 선을 어디에 그을지를 개발자가 속성 하나로 정할 수 있다는 게 잘 만든 API라고 느꼈습니다.

## 4. AI가 만진 자리를 눈에 보이게

AI가 뭘 했는지 사용자가 모르면 불안하겠죠. 그래서 AI가 건드린 영역을 하이라이트했는데, 두 경로가 방법이 완전히 달랐습니다.

WebMCP는 브라우저가 상태를 **CSS 의사클래스로 노출**합니다. 그래서 스타일만 덮어쓰면 끝입니다.

```css
form:tool-form-active { outline: 3px solid #e60012; }   /* 에이전트가 채운 폼 */
:tool-submit-active   { animation: aiPulse 1.1s infinite; }  /* 그 폼의 제출 버튼 */
```

자바스크립트 없이 CSS 두 줄입니다. `:hover`나 `:focus`처럼 브라우저가 알아서 붙여주니까요.

서버측 MCP는 그런 게 없습니다. 브라우저 밖에서 일어난 일이니까요. 그래서 서버가 "이번에 바뀐 영역은 `cart`야" 하고 이름을 스냅샷에 담아 보내고 브라우저가 그걸 읽어 3.4초간 클래스를 붙였다 떼는 코드를 직접 짜야 했습니다.

같은 기능인데 한쪽은 CSS 두 줄, 다른 쪽은 서버-클라이언트 왕복 로직입니다. **WebMCP가 왜 브라우저 표준이어야 하는지**를 가장 체감했던 지점이었어요.

아래는 브라우저를 열어둔 채 **밖에서** MCP 클라이언트로 `set_cart_item`을 호출한 직후의 화면입니다. 이 탭에서는 아무도 아무것도 누르지 않았습니다.

![외부 MCP 호출 직후 브라우저가 즉시 따라온 화면](./screenshots/05-mcp-sync.png)

상단에 `MCP: 슈퍼 마리오 오디세이 × 3` 토스트가 뜨고 장바구니에만 빨간 테두리가 붙었습니다. 검색 결과 목록은 안 바뀌었으니 테두리도 없고요. 서버가 "이번에 바뀐 건 `cart`야"라고 알려준 그대로입니다.

---

# 아직 이런 건 안 됩니다

솔직하게 한계도 적어두겠습니다.

**1. 아직 크롬 플래그 뒤에 있습니다.** Chrome 149 이상에서 `chrome://flags/#enable-webmcp-testing`을 켜야 쓸 수 있습니다. 일반 사용자 환경에서는 아직 못 씁니다.

**2. 스펙이 바뀝니다.** W3C 커뮤니티 그룹 초안 단계라 API가 계속 변하고 있습니다. 당장 `navigator.modelContext`가 Chrome 150에서 deprecated되고 `document.modelContext`로 옮겨갔습니다. 지금 프로덕션에 넣을 기술은 아닙니다.

**3. 외부 에이전트는 못 붙습니다.** 앞서 말한 전송 계층 문제입니다. 불가능하다는 뜻은 아니고요, 확장 프로그램으로 페이지 툴을 로컬 MCP 서버로 중계하거나 CDP 기반 브리지를 쓰는 방식이 이미 널리 쓰입니다. 다만 표준화되지 않았을 뿐입니다. 제가 데모에 서버측 MCP 엔드포인트를 함께 둔 것도 이 때문입니다.

**4. 프롬프트 인젝션은 여전히 숙제입니다.** 페이지가 툴을 노출할 수 있다는 건, 악의적인 페이지도 노출할 수 있다는 뜻이죠. "이 툴을 무조건 실행해"라고 설명에 박아둔 툴을 에이전트가 순진하게 실행하면 어떻게 될까요. 사용자 확인 단계를 어디에 둘지가 앞으로 계속 논의될 부분입니다.

---

# 마무리

만들어보고 나서 가장 크게 남은 생각은 이겁니다.

> 프론트엔드 개발자에게 **새로운 사용자**가 생겼다.

지금까지 우리가 만든 UI의 사용자는 사람이었습니다. 그래서 시맨틱 태그를 쓰고 `label`을 붙이고, `aria-*`를 챙겼죠. 스크린 리더를 쓰는 사용자를 위해서요.

WebMCP는 여기에 AI 에이전트를 하나 더 얹습니다. 재밌는 건 **둘이 요구하는 게 거의 같다**는 점입니다. `<div>` 떡칠 대신 `<form>`과 `<input type="date">`를 제대로 쓰고 각 입력이 뭘 의미하는지 설명을 붙여두는 것. 접근성을 잘 챙긴 페이지가 AI에게도 잘 읽히는 페이지입니다.

아쉬웠던 점도 있는데요. 스펙 문서가 아직 부실해서 "이게 왜 안 되지"를 붙잡고 있는 시간이 꽤 길었습니다. 결국 DevTools의 WebMCP 패널을 계속 열어놓고 스키마가 어떻게 합성되는지 눈으로 확인해가며 만들었습니다. 지금 시작하시는 분들은 **이 패널부터 켜두시는 걸** 강력히 추천드립니다.

그래도 `<form>`에 속성 몇 개 붙였더니 AI가 제 쇼핑몰에서 게임을 검색하고 장바구니에 담는 걸 봤을 때는, 웹이 다음 단계로 넘어가는 걸 살짝 엿본 기분이었습니다.

싸피에서 프로젝트 하실 때 한 번쯤 실험해보시면 재밌을 것 같아요. 저는 이번 데모를 만드는 데 하루도 안 걸렸습니다. 기존 폼에 속성만 붙이면 되니까요!

---

# 참고 자료

- [WebMCP 스펙 초안 (W3C Web Machine Learning CG)](https://webmachinelearning.github.io/webmcp/)
- [Chrome for Developers — WebMCP](https://developer.chrome.com/docs/ai/webmcp)
- [Model Context Protocol 공식 문서](https://modelcontextprotocol.io/)
- [WebMCP 스펙 저장소 (이슈 논의가 활발합니다)](https://github.com/webmachinelearning/webmcp)
- 이번 데모 저장소: [eomgerm/web-mcp-demo](https://github.com/eomgerm/web-mcp-demo)
