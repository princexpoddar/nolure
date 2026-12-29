import { checkMessage, draftNotice, EARLIEST_ERASURE, erasureDates, forgeCopy, isApproved, LANGUAGES, lintNotice } from './index.js';

// 2026-07-28 dropped the initialize handshake, but most clients still use it, so both work.
const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2024-11-05'];
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CAPABILITIES_KEY = 'io.modelcontextprotocol/clientCapabilities';
const SERVER = { name: 'nolure', version: '0.1.0' };
const INSTRUCTIONS = "Use these when writing or reviewing a message that says someone's data or account will be erased, such as a notice under Rule 8(2) of India's DPDP Rules. Start from write_notice. If the wording changes, run check_notice again: only approved: true is ready to send, and a clean list of lures is not approval. The company name and the data are set by the team, so don't try to change them.";

const string = (description) => ({ type: 'string', description });
const tool = (name, description, properties, required, run) => ({
  run,
  definition: {
    name,
    description,
    inputSchema: { type: 'object', properties, required, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
});

// The team sets the company and data when it starts the server. If the AI could choose
// them, it could copy a scammer's words in and have them approved.
const TOOLS = [
  tool('write_notice', 'Write a data-erasure notice from the approved wording. It has no link, number or code for a scammer to swap.', {
    date: string('Erasure date, YYYY-MM-DD'),
    lang: { type: 'string', enum: LANGUAGES, description: 'Language, English by default' },
  }, ['date'], ({ date, lang }, team) => ({ notice: draftNotice({ ...team, date, lang }) })),

  tool('check_notice', "Check a data-erasure notice before it's sent. Says whether it's exactly the approved wording, what a scammer could swap, and what their copy would look like.", {
    notice: string('The full text of the notice'),
  }, ['notice'], ({ notice }, team) => {
    const { parts, hidden, added } = forgeCopy(notice);
    return {
      approved: isApproved(notice, team),
      ...lintNotice(notice),
      scammersCopy: parts.map(({ text, changed }) => (changed ? `[[${text}]]` : text)).join(''),
      note: hidden ? "Nobody can see where the marked part goes, so the scammer's copy can look exactly the same."
        : added ? 'There was nothing to swap, so the scammer had to add the marked part.'
          : 'The scammer only had to change the marked part.',
    };
  }),

  tool('check_received_message', 'For someone who received a message about their data or account. Lists what not to trust in it. It never says a message is genuine.', {
    message: string('The full text of the message'),
    received_on: string('The day it arrived, YYYY-MM-DD. Today by default'),
  }, ['message'], ({ message, received_on: receivedOn }) => checkMessage(message, receivedOn)),

  tool('erasure_dates', "When India's 3-year inactivity rule first allows someone's data to be erased, and the last day to warn them. Gives both readings of the rule.", {
    last_active: string('The day they last used the service, YYYY-MM-DD'),
  }, ['last_active'], ({ last_active: lastActive }) => ({ readings: erasureDates(lastActive) })),
];

function call({ name, arguments: input = {} }, team) {
  const { run, definition } = TOOLS.find((t) => t.definition.name === name);
  const { properties, required } = definition.inputSchema;
  try {
    for (const key of required) if (input[key] === undefined) throw new TypeError(`${key} is required`);
    for (const [key, value] of Object.entries(input)) {
      if (!Object.hasOwn(properties, key)) throw new TypeError(`Unknown argument: ${key}`);
      if (typeof value !== 'string') throw new TypeError(`${key} must be text`);
      if (value.length > 20_000) throw new RangeError(`${key} is too long`);
    }
    const result = run(input, team);
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result };
  } catch (error) {
    // The model can read this and try again.
    return { content: [{ type: 'text', text: error.message }], isError: true };
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Answer one JSON-RPC message, or return undefined if it doesn't need an answer. */
export function handleMessage(message, team) {
  const { id, method, params } = isObject(message) ? message : {};
  const validId = typeof id === 'string' || Number.isInteger(id);
  const fail = (code, text, data) => ({ jsonrpc: '2.0', ...(validId && { id }), error: { code, message: text, ...(data && { data }) } });
  if (message?.jsonrpc !== '2.0' || typeof method !== 'string' || (id !== undefined && !validId)) return fail(-32600, 'Not a JSON-RPC request');
  if (id === undefined) return undefined;

  const meta = params?._meta;
  const modern = isObject(meta) && Object.hasOwn(meta, VERSION_KEY);
  if (modern) {
    if (typeof meta[VERSION_KEY] !== 'string') return fail(-32602, `${VERSION_KEY} must be text`);
    if (meta[VERSION_KEY] !== MODERN) return fail(-32022, 'Unsupported protocol version', { supported: [MODERN, ...LEGACY], requested: meta[VERSION_KEY] });
    if (!isObject(meta[CAPABILITIES_KEY])) return fail(-32602, `${CAPABILITIES_KEY} is required`);
  }
  const reply = (result, cache) => ({
    jsonrpc: '2.0',
    id,
    result: modern
      ? { resultType: 'complete', ...result, ...(cache && { ttlMs: 3_600_000, cacheScope: 'public' }), _meta: { 'io.modelcontextprotocol/serverInfo': SERVER } }
      : result,
  });

  try {
    if (method === 'tools/list') return reply({ tools: TOOLS.map((t) => t.definition) }, true);
    if (method === 'tools/call') {
      if (!TOOLS.some((t) => t.definition.name === params?.name)) return fail(-32602, 'Unknown tool');
      if (params.arguments !== undefined && !isObject(params.arguments)) return fail(-32602, 'arguments must be an object');
      return reply(call(params, team));
    }
    if (modern) {
      if (method === 'server/discover') return reply({ supportedVersions: [MODERN, ...LEGACY], capabilities: { tools: {} }, instructions: INSTRUCTIONS }, true);
    } else if (method === 'initialize') {
      const version = LEGACY.includes(params?.protocolVersion) ? params.protocolVersion : LEGACY[0];
      return reply({ protocolVersion: version, capabilities: { tools: {} }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    } else if (method === 'ping') return reply({});
    return fail(-32601, 'Unknown method');
  } catch {
    return fail(-32603, 'Something went wrong');
  }
}

/** One JSON message per line in, one per line out. */
export async function serve(input, output, team) {
  // Fail now, with a clear message, if the company or data could never be approved.
  draftNotice({ ...team, date: EARLIEST_ERASURE });
  for await (const line of input) {
    if (!line.trim()) continue;
    let message;
    let answer;
    try {
      message = JSON.parse(line);
    } catch {
      answer = { jsonrpc: '2.0', error: { code: -32700, message: 'Not valid JSON' } };
    }
    answer ??= handleMessage(message, team);
    if (answer) output.write(`${JSON.stringify(answer)}\n`);
  }
}
