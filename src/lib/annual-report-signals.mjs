// How a commit is attributed to a coding agent. Only an explicit signature counts: the commit
// author, a `Co-authored-by` trailer, or the line a tool adds to its own commits. Code written
// with an agent and committed without a signature is invisible here, so shares are lower bounds.
//
// `identity` is matched against names and addresses, where a bare word could be a person;
// `tool` is matched only in lines that exist to name a tool, such as `Assisted-by`.
export const CODING_AGENTS = [
  { key: 'claude', name: 'Claude', identity: /@anthropic\.com|\bclaude(\[bot\]|[ -]code)?\s*<|claude[-/ ](code|opus|sonnet|haiku|fable)/i, tool: /claude|anthropic/i },
  { key: 'codex', name: 'Codex / GPT', identity: /(noreply|codex)@openai\.com|\bcodex(\[bot\]|-connector\[bot\])?\s*<|\bgpt-\d/i, tool: /codex|gpt|openai/i },
  { key: 'copilot', name: 'GitHub Copilot', identity: /\+copilot@users\.noreply\.github\.com|copilot-swe-agent|\bcopilot(\[bot\])?\s*</i, tool: /copilot/i },
  { key: 'cursor', name: 'Cursor', identity: /cursoragent@cursor\.com|\bcursor agent\s*</i, tool: /\bcursor\b/i },
  { key: 'devin', name: 'Devin', identity: /devin-ai-integration|@cognition\.ai/i, tool: /\bdevin\b/i },
  { key: 'gemini', name: 'Gemini', identity: /gemini-code-assist|gemini-cli|google-labs-jules|\bgemini[- ]\d/i, tool: /gemini|\bjules\b/i },
  { key: 'other', name: 'Other', identity: /openhands@all-hands\.dev|amp@ampcode\.com|\(aider\)|aider@aider\.chat|noreply@opencode\.ai|\bopencode(-agent)?(\[bot\])?\s*<|factory-droid|@factory\.ai|agent@warp\.dev|capy-ai\[bot\]|\bhermes agent\s*<|qwen-coder/i, tool: /\S/ },
];

// Files that a repository keeps for agents rather than for people.
export const AGENT_FILES = [
  { key: 'agents', path: 'AGENTS.md' },
  { key: 'claude', path: 'CLAUDE.md' },
  { key: 'claudeDir', path: '.claude' },
  { key: 'agentsDir', path: '.agents' },
  { key: 'copilot', path: '.github/copilot-instructions.md' },
  { key: 'cursor', path: '.cursor' },
  { key: 'mcp', path: '.mcp.json' },
];

const lines = (message, pattern) => String(message || '').split('\n').filter((line) => pattern.test(line)).join('\n');

const identity = (author) => author ? `${author.user?.login || ''} ${author.name || ''} <${author.email || ''}>` : '';

export function classifyCommit({ message, author }) {
  const people = [identity(author), lines(message, /^\s*co-authored-by:/i)].join('\n');
  const tools = lines(message, /^\s*(assisted|generated)-by:\s*\S|generated with \[/i).replace(/^\s*(assisted|generated)-by:/gim, '');
  const found = CODING_AGENTS.filter((agent) => agent.identity.test(people) || agent.tool.test(tools)).map(({ key }) => key);
  return found.length > 1 ? found.filter((key) => key !== 'other') : found;
}

const AUTOMATION = /\[bot\]|\bbot\b|[a-z]bot\b|dependabot|renovate|github[- ]actions|actions-user|web-flow|copybara|automat|(^|[-_.])(robot|ci|agent)([-_.@]|$)|releaser|infra-team|devops-|-sync\b/i;

// Service accounts that push on behalf of others: release jobs, mirrors, CI, agents.
export const isAutomation = (name) => AUTOMATION.test(name);

// The account behind a commit, or null for automation and coding agents.
export function humanAuthor({ author }) {
  if (!author) return null;
  const name = String(author.user?.login || author.email || author.name || '').toLowerCase();
  if (!name || isAutomation(name) || isAutomation(author.name || '') || /noreply@github\.com/i.test(author.email || '')) return null;
  return CODING_AGENTS.some((agent) => agent.identity.test(identity(author))) ? null : name;
}
