// AI 도구의 흔적을 찾는 패턴. 유일한 위치이며 commit-msg 훅과 CI가 같이 쓴다(CONTRIBUTING.md).
// 사람 공동 작성자는 허용해야 하므로 AI 이름·이메일로만 거절한다. "Devin"처럼 사람도 쓰는
// 이름은 도구 표기(Devin AI, 봇 계정)만 잡는다.

const EMAILS = [
  /^noreply@anthropic\.com$/,
  /^(noreply|codex)@openai\.com$/,
  /^cursoragent@cursor\.com$/,
  /@aider\.chat$/,
  /^(\d+\+)?copilot@(users\.noreply\.)?github\.com$/,
  /(claude|anthropic|copilot|copilot-swe-agent|cursor|cursoragent|codex|chatgpt-codex-connector|openai|coderabbit|coderabbitai|gemini|gemini-code-assist|devin-ai-integration|aider)\[bot\]@/,
];

const NAMES = [
  /^claude( (code|opus|sonnet|haiku|fable|instant|\d).*)?$/,
  /^(github )?copilot( .*)?$/,
  /^copilot-swe-agent/,
  /^cursor( ?agent)?$/,
  /^coderabbit( ?ai)?$/,
  /^(openai )?codex( .*)?$/,
  /^(openai|chatgpt( .*)?)$/,
  /^gemini([ -](cli|code[ -]assist|pro|flash|\d).*)?$/,
  /^devin( ai|-ai-integration)/,
  /^aider( \(.*\))?$/,
  /^(claude|cursor|codex|openai|coderabbit|coderabbitai|gemini|aider|chatgpt-codex-connector)\[bot\]$/,
];

const TRAILER =
  /^\s*(?:[-*>]\s*)?(?:co-authored-by|co-developed-by|assisted-by|generated-by|signed-off-by)\s*:\s*(.*)$/i;
const SIGNATURE =
  /generated\s+(?:with|by)\s*:?\s*[[*_`]*\s*(?:claude|anthropic|(?:github )?copilot|cursor|codex|chatgpt|openai|gemini|devin|aider|coderabbit)\b/i;
const SESSION = /^\s*claude-session\s*:|https:\/\/claude\.ai\/code\/session/i;
const EMAIL_IN_TEXT = /[\w.+[\]-]+@[\w.-]+\.\w+/g;

const isAiEmail = (email) => EMAILS.some((pattern) => pattern.test(email.toLowerCase()));

/** 작성자·커미터·트레일러의 이름과 이메일이 AI 도구의 것인지 본다. */
export function isAiIdentity(name, email = "") {
  const normalized = name.trim().toLowerCase();
  return isAiEmail(email.trim()) || NAMES.some((pattern) => pattern.test(normalized));
}

function isTraceLine(line) {
  const trailer = TRAILER.exec(line);
  if (trailer) {
    const [, name = "", email = ""] = /^([^<]*)(?:<([^>]*)>)?/.exec(trailer[1]) ?? [];
    if (isAiIdentity(name, email)) return true;
  }
  return (
    line.includes("\u{1F916}") ||
    SIGNATURE.test(line) ||
    SESSION.test(line) ||
    (line.match(EMAIL_IN_TEXT) ?? []).some(isAiEmail)
  );
}

/** 흔적이 있는 줄을 돌려준다. 빈 배열이면 통과. */
export function findAiTraces(text) {
  return text.split(/\r?\n/).filter(isTraceLine);
}
