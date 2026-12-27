import { normalize } from './normalize.js';

const TLD =
  'com|in|org|net|co|io|ai|app|dev|shop|store|online|site|xyz|top|live|click|link|info|biz|me|ly|gl|gg|cc|tk|ru|cn|uk|us|to|page|web|club|vip|win|fun|games?|support|help|bank|gov|edu|example|test|invalid|localhost';

const FIX = {
  link: 'Remove it. Say "open the app yourself" instead.',
  phone: 'Remove it. Point to the help section inside the app.',
  email: 'Remove it. Point to the help section inside the app.',
  handle: 'Remove it. A scammer can swap in their own account.',
  payment: 'Remove it. Keeping an account never needs a payment.',
  code: 'Remove it. Logging in should be enough.',
  credential: 'Never ask for this in a message.',
  reply: 'Remove it. Logging in should be the way to respond.',
  install: 'Remove it. The person already has an account and knows the app.',
  qr: 'Remove it. A QR code is a link nobody can read.',
};

// Concrete targets. Saying "never" near one of these doesn't make it safe.
const TARGETS = [
  ['email', /(?<![\p{L}\d._%+-])[\p{L}\d._%+-]+\s?@\s?[a-z\d-]+(?:\s?\.\s?[a-z\d-]+)*\s?\.\s?[a-z]{2,}/giu],
  ['email', /(?<![a-z\d._-])(?!(?:login|log|in|visit|go|us|app|account|shop|look|available)\b)[a-z\d._-]+\s*[([]?\s*\bat\b\s*[)\]]?\s*[a-z\d-]+\s*[([]?\s*\bdot\b\s*[)\]]?\s*[a-z]{2,}/gi],
  ['payment', /(?<![a-z\d._-])[a-z\d._-]{2,}@[a-z]{2,}\b/gi],
  ['handle', /(?<![\w.])@\s?[a-z\d_.]{3,}/gi],
  ['link', /\b[a-z][a-z\d+-]{1,30}:\/\/\S+/gi],
  ['link', /\b(?:h(?:tt|xx)ps?|ftp)\s*:\s*\/\s*\/\s*\S+/gi],
  ['link', /\bwww\s*\.\s*\S+/gi],
  ['link', new RegExp(`(?<![\\p{L}\\d_@.-])(?:[\\p{L}\\d-]+\\.)+(?:${TLD}|${TLD.toUpperCase()})(?![\\p{L}\\d])(?:[/?#:]\\S*)?`, 'gu')],
  ['link', /(?<![\w@.-])[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}\/\S+/gi],
  ['link', new RegExp(`(?<![\\p{L}\\d-])[\\p{L}\\d-]+\\s*[([{]\\s*(?:dot|\\.)\\s*[)\\]}]\\s*(?:${TLD})\\b`, 'giu')],
  ['link', new RegExp(`(?<![\\p{L}\\d-])[\\p{L}\\d-]+\\s+(?:dot|point|डॉट|बिंदु|बिन्दु|ডট|বিন্দু|டாட்|புள்ளி)\\s+(?:${TLD}|कॉम|इन|কম|காம்)(?![\\p{L}])`, 'giu')],
  ['link', /(?<![a-z\d-])[a-z\d-]+(?:\s+\.\s*|\.\s+)(?:com|org|net|co\s*\.\s*in|example|test)\b/g],
  ['install', /(?<!\S)\S*\.(?:apk|exe|xapk|ipa|zip|rar|pdf|docx?|html?)\b/gi],
  ['phone', /[*#][\d*o]{2,}#/gi],
  ['payment', /(?<![a-z\d._-])[a-z\d._-]{2,}\s*[([]\s*at\s*[)\]]\s*[a-z]{3,}/gi],
];

const WORD_GAP = '[^.!?।\\n]{0,40}?';

// Instructions. These are fine when negated: "we will never ask for your OTP".
const REQUESTS = [
  ['link', /\b(?:click|tap|press)\s+(?:here|below|on\s+(?:the|this)\s+(?:link|button))\b|\b(?:link|button)\s+(?:below|above|given|here)\b|\b(?:click|tap|open|use|visit|follow)\s+(?:on\s+)?(?:the|this|our|your)?\s*(?:[a-z]+\s+)?(?:link|url|website)\b/gi],
  ['link', /\b(?:on|to|at|via|visit)\s+(?:our|the)\s+(?:web\s?site|site|web\s?page)\b|(?:वेबसाइट|साइट)\s*(?:पर|:)|बटन\s*(?:को\s*)?(?:दबा|टैप)|\bsearch\s+(?:for\s+)?\S+\s+(?:and|on)\b/giu],
  ['link', /\b(?:in|into|with|using|open)\s+(?:your|a|the|any)\s+(?:web\s+|phone\s+)?browser\b|\b(?:full\s+stop|period)\s*,?\s+then\b/gi],
  ['link', /लिंक(?!\s*(?:आपने|जो\s))|यहा[ँं]\s*(?:क्लिक|टैप)|\blink\s+(?:par|pe)\b|\byaha[na]?\s+(?:click|tap)\b|লিঙ্ক|লিংক|இணைப்ப|லிங்க்|இணையதளத்து|ब्राउ(?:ज़|ज़|ज)र\s*(?:में|पर)|ব্রাউজারে/giu],
  ['reply', /(?<!\bin\s)\breply\b|\brespond\s+(?:with|to\s+this)\b|\bmissed\s+call\b|\bkindly\s+revert\b|\b(?:leave|send)\s+(?:us\s+)?a\s+(?:voice\s?mail|voice\s+note)\b|\bjawab\s+(?:me|mein|do|dein)\b|\b(?:write|text|message|get|send)\s+back\b|\b(?:answer|press|send|type)\s+["']?(?:\d|yes|no|hi|hello|ok)\b(?!\s*(?:hours?|days?|months?|years?))|\b(?:is(?:i)?|this)\s+(?:message|sms|number)\s+(?:pe|par|ka\s+jawab)\b|\b(?:haan?|yes|hi|ok)\s+(?:ya\s+\w+\s+)?(?:likh\w*|bhej\w*|type)\b/gi],
  ['reply', new RegExp(`\\b(?:SMS|[Ss]ms|[Tt]ext|[Tt]ype|[Ss]end)\\s+["']?[A-Z]{2,}\\d*["']?${WORD_GAP}\\bto\\b`, 'g')],
  ['reply', /रिप्लाई|(?:जवाब|उत्तर)\s*(?:दें|दे|भेजें|में)|मिस्ड\s*कॉल|(?:SMS|एसएमएस|मैसेज)\s*(?:करें|भेजें)|\d\s*दबा(?:एं|एँ|कर)|(?:हमें|हमको)\s*वापस\s*भेज|लिखकर\s[^.!?।\n]{0,25}(?:भेज|SMS)|রিপ্লাই|উত্তর(?:ে)?\s[^.!?।\n]{0,25}(?:দিন|পাঠান|লিখ)|মিসড\s*কল|பதில்\s*அனுப்ப|பதிலளி|மிஸ்டு\s*கால்/gu],
  ['credential', new RegExp(`\\b(?:enter|share|send|give|provide|tell|write|read\\s+out|submit|type|confirm|verify|quote|forward|bata\\w*|bhej\\w*|dal\\w*)\\b${WORD_GAP}\\b(?:otp|one[- ]time\\s+password|m?pin(?!\\s*code)|passcode|password|cvv|aadhaar|pan|date\\s+of\\s+birth|(?:card|account)\\s+number)\\b`, 'gi')],
  ['credential', new RegExp(`(?:\\b(?:otp|m?pin|password|cvv|aadhaar)\\b|ओटीपी|पासवर्ड|पिन(?!\\s*कोड)|आधार\\s*(?:नंबर|नम्बर)|ওটিপি|পাসওয়ার্ড|পিন|ஓடிபி|கடவுச்சொல்)${WORD_GAP}(?:\\b(?:bata\\w*|bhej\\w*|dal\\w*|share|enter)\\b|डाल|दर्ज|लिखें|लिख\\s*कर|भेज|बता|साझा|शेयर|मांग|माँग|দিন|পাঠা|শেয়ার|চাই|লিখুন|বলুন|জানান|அனுப்ப|பகிர|உள்ளிட|கேட்|சொல்ல|தெரிவி)`, 'giu')],
  ['code', /\b(?:use|enter|apply|quote|type|send|share)\s+(?:the\s+|this\s+|your\s+)?(?:[a-z-]+\s+){0,2}code\b|\b(?:verification|restore|reactivation|unlock)\s*code\b/gi],
  ['code', /कोड\s*(?:का\s*)?(?:डाल|दर्ज|इस्तेमाल|उपयोग|भेज)|\bcode\s+(?:dal\w*|use\s+kar\w*|bhej\w*)|কোড\s*(?:দিন|ব্যবহার|লিখুন)|குறியீட்டை/giu],
  ['install', /\b(?:install(?!\s+date|ed)|sideload)\b|\bdownload\s+(?:and\s+\w+\s+)?(?:the|our|this|new|latest|updated)\s+(?:[a-z]+\s+){0,2}(?:app|apk|file|version|form|attachment|pdf)\b|(?:ऐप|एप)\s[^.!?।\n]{0,20}(?:डाल\s*लें|डालें)|\bupdate\s+(?:the|your|our)\s+(?:[a-z]+\s+)?app\b|\b(?:open|see|view|fill)\s+(?:the\s+)?(?:attached|attachment|enclosed)\b|\battached\s+(?:file|form|document|pdf)\b|\bunzip\b|\b(?:from|open|run|use)\s+the\s+(?:file|form|attachment)\b|\bunknown\s+sources\b|\bscreen[- ]?shar\w+|\b(?:add|get)\s+(?:a|an|the|our)\s+(?:new\s+|latest\s+)?(?:[a-z-]+\s+)?(?:app|version)\b/gi],
  ['install', /फ़ाइल\s*(?:को\s*)?खोल|इंस्टॉल|इन्स्टॉल|ऐप\s*(?:को\s*)?डाउनलोड|अटैचमेंट|\bapp\s+download\s+kar\w*|ইনস্টল|ইন্সটল|நிறுவ|பதிவிறக்க/giu],
  ['payment', /\b(?:pay|send|transfer|deposit|clear|settle|renew\s+for)\s+(?:(?:a|an|the|just|only|us|small)\s+)*(?:₹|rs\b|inr\b|\d|[a-z]*\s*(?:fee|charge|amount|deposit|dues))|\b(?:bank|wire)\s+transfer\b|\bifsc\b|\bvpa\b|\brefundable\b|\bcollect\s+request\b|\bपैसे\s+भेज|\b(?:via|through|using|by|on)\s+(?:any\s+)?upi\b/gi],
  ['payment', /\b(?:complete|make|finish)\s+(?:the|your|a)?\s*(?:[a-z]+\s+)?payment\b|\b(?:for|at)\s+(?:just|only)\s+(?:₹|rs\.?|inr)\s*\d/gi],
  ['payment', /(?:₹|रुपये|रु\.?|शुल्क|फीस|টাকা|ரூபாய்|கட்டணம்)[^.!?।\n]{0,25}(?:भुगतान\s*कर|जमा\s*कर|भेज|दे\s*कर|পাঠা|দিন|செலுத்த)/gu],
  ['handle', /\b(?:whatsapp|telegram|dm|message|ping)\s+(?:us|me|our|on|kar\w*)\b|\b(?:join|follow|add|find)\s+(?:us\s+on\s+|our\s+|the\s+|this\s+)?(?:[a-z]+\s+)?(?:whatsapp|telegram|instagram|insta|facebook|discord)\b|\b(?:on|via|par|to)\s+(?:our\s+|the\s+)?(?:whatsapp|telegram|instagram|insta|facebook|discord)\b|\bour\s+(?:whatsapp|telegram|discord|inbox|dms?)\b|\bmessage\s+the\s+(?:page|account)\b|\bwhatsapp\s+(?:\S+\s+)?(?:pe|par|number)\b|(?:व्हाट्सएप|व्हाट्सऐप|टेलीग्राम)|হোয়াটসঅ্যাপ|வாட்ஸ்அப்/giu],
  ['qr', /\bqr\b|\bcamera\s+(?:at|on|over)\b|\bscan\s+(?:the|this|our)?\s*(?:[a-z]+\s+)?(?:code|image|square)\b|कैमर[ाे]\s[^.!?।\n]{0,20}(?:दिखा|स्कैन)|क्यूआर|स्कैन|কিউআর|স্ক্যান|ஸ்கேன்/giu],
  ['phone', /\b(?:call|phone|ring|dial)\s+(?:us|our|the\s+(?:number|helpline))\b/gi],
];

// "Don't lose your data" is pressure, not a promise, so it doesn't count here.
const NEG_BEFORE = /\b(?:never|without|no|not|cannot|nor|(?:do|does|did|will|wo|ca|is|are|has|have)n't|mat|kabhi\s+nahi\w*)\b(?!\s+(?:lose|miss|delay|wait|ignore|forget|let|worry|risk|longer|later|active|used|logged|opened|be\s+(?:able|erased)))/i;
const NEG_AFTER = /\b(?:not|never|cannot|can't|isn't|aren't|won't|nahi\w*(?!\s*to\b)|mat|na)\b|(?:नहीं|नही(?!ं)|(?<![\p{L}\p{M}])न(?![\p{L}\p{M}])|मत(?![\p{L}\p{M}]))(?!\s*तो)|(?<![\p{L}\p{M}])না(?![\p{L}\p{M}])(?!\s*হলে)|নেই|নয়|இல்லை(?!யெனில்|யென்றால்|\s*என்றால்)|வேண்டாம்|மாட்டோம்|மாட்டா/iu;
const NEG_BEFORE_INDIC = /कभी|कोई\s|(?<![\p{L}\p{M}])न\s|কখনও|কখনো|কোনো|எந்த|ஒருபோதும்/u;

function sentenceAround(text, start, end) {
  const stop = /[!?।\n;]|\.(?=\s|$)/;
  return {
    before: text.slice(Math.max(0, start - 300), start).split(stop).at(-1),
    after: text.slice(end, end + 300).split(stop)[0],
  };
}

// "We won't delete it if you tell us your PIN": the "won't" belongs to another clause.
const NEW_CLAUSE = /\b(?:if|unless|until|but|instead|just|simply|agar|lekin|bas)\b|अगर|लेकिन|(?<!\p{L})बस(?!\p{L})/iu;

function isNegated(type, text, start, end) {
  const around = sentenceAround(text, start, end);
  const before = around.before.split(NEW_CLAUSE).at(-1);
  const after = type === 'reply' ? around.after.split(',')[0] : around.after;
  const match = text.slice(start, end);
  const near = before.split(/\s+/).slice(-9).join(' ');
  const next = after.split(/\s+/).slice(0, 8).join(' ');
  if (NEG_BEFORE.test(near)) return true;
  if (NEG_BEFORE_INDIC.test(near) && NEG_AFTER.test(`${match} ${after}`)) return true;
  return NEG_AFTER.test(next) || NEG_AFTER.test(match);
}

const CALL_WORDS = /call|phone|dial|ring|helpline|toll|care|contact|whatsapp|sms|text|tel\b|mob|कॉल|फ़ोन|फोन|हेल्पलाइन|नंबर\s*पर|संपर्क|কল|ফোন|হেল্পলাইন|அழை|எண்ணில்|எண்ணுக்கு/iu;
const CALL_WORDS_AFTER = /^\s*(?:पर|par|pe|এ|নম্বরে|எண்ணுக்கு|எண்ணில்)\s*(?:sms|call|कॉल|मैसेज|কল|ফোন|அழை)/iu;
const REFERENCE_WORDS = /(?:ऑर्डर|रेफरेंस|संदर्भ|ग्राहक|खिलाड़ी|खिलाड़ी|খেলোয়াড়|খেলোয়াড়|অর্ডার|রেফারেন্স|গ্রাহক|ஆர்டர்|குறிப்பு|வாடிக்கையாளர்)[^.!?।\n]{0,12}$|(?:order|ref(?:erence)?|txn|transaction|ticket|request|case|invoice|account|customer|user|player|member|notice|gst(?:in)?|cin)\s*(?:id|no\.?|number|#)?\s*[:#-]?\s*[a-z-]*$/i;

const NUMBER_WORD = 'zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple|shunya|ek|do|teen|char|chaar|paanch|panch|chhe|che|saat|sat|aath|nau|शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ';
const SPELLED_NUMBER = new RegExp(`(?<![\\p{L}])(?:(?:${NUMBER_WORD})(?![\\p{L}\\p{M}])[\\s,.-]*){5,}`, 'giu');

function findPhones(text) {
  const found = [...text.matchAll(SPELLED_NUMBER)].map((m) => ({ type: 'phone', match: m[0].trim(), index: m.index }));
  for (const m of text.matchAll(/(?<![\p{L}\d₹#,])\+?\(?\d(?:[\s()./-]{0,3}\d){2,14}(?![\d])/gu)) {
    const digits = m[0].replace(/\D/g, '');
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    const called = CALL_WORDS.test(before) || CALL_WORDS_AFTER.test(text.slice(m.index + m[0].length));
    if (REFERENCE_WORDS.test(before) && !/care|helpline|call|phone|सेवा|कॉल|फ़ोन|हेल्प|সেবা|কল|சேவை/iu.test(before)) continue;
    const mobile = /^(?:(?:00)?91|0)?[6-9]\d{9}$/.test(digits);
    const tollFree = /^1[89]00\d{6,7}$/.test(digits);
    const landline = /^0\d{9,10}$/.test(digits) || (m[0].startsWith('+') && digits.length > 9);
    const isDate = /^\d{1,4}[\s./-]\d{1,2}[\s./-]\d{1,4}$/.test(m[0]);
    const isYear = /^(?:19|20)\d\d$/.test(digits);
    const shortCode = called && !isDate && !isYear && !/^\d+\s+\d{1,2}$/.test(m[0]);
    if (mobile || tollFree || landline || shortCode) found.push({ type: 'phone', match: m[0].trim(), index: m.index });
  }
  return found;
}

/** Links, numbers and accounts, with their positions in the normalized text. */
export function findTargets(message) {
  let text = normalize(message);
  const found = [];
  const wrapped = text.match(/(?<![\w@.-])[a-z\d-]+\.[a-z]{2,}\n[a-z]{1,10}\/\S+/);
  if (wrapped) found.push({ type: 'link', match: wrapped[0].replace('\n', ''), index: wrapped.index, length: wrapped[0].length });

  for (const [type, pattern] of TARGETS) {
    // Blank out each hit, keeping its length so later positions still line up.
    text = text.replace(pattern, (match, index) => {
      found.push({ type, match: match.trim(), index });
      return ' '.repeat(match.length);
    });
  }
  found.push(...findPhones(text));
  // 98O5O style: letters standing in for zeros and ones.
  for (const { 0: run, index } of text.matchAll(/(?<![\p{L}\d])(?=[\doOlI -]*\d)[\doOlI][\doOlI -]{8,14}[\doOlI](?![\p{L}\d])/gu)) {
    const digits = run.replace(/[oO]/g, '0').replace(/[lI]/g, '1').replace(/\D/g, '');
    if (/[oOlI]/.test(run) && /^(?:91|0)?[6-9]\d{9}$/.test(digits)) found.push({ type: 'phone', match: run.trim(), index });
  }
  return { text, found };
}

/**
 * Known lures in a message. Finding none doesn't mean there are none.
 * @returns {{type: string, match: string, fix: string}[]}
 */
export function findLures(message) {
  const { text, found } = findTargets(message);

  for (const [type, pattern] of REQUESTS) {
    for (const m of text.matchAll(pattern)) {
      if (!isNegated(type, text, m.index, m.index + m[0].length)) found.push({ type, match: m[0].trim() });
    }
  }

  const seen = new Set();
  return found
    .filter(({ type, match }) => {
      const key = `${type}:${match.toLowerCase()}`;
      return !seen.has(key) && seen.add(key);
    })
    .map(({ type, match }) => ({ type, match, fix: FIX[type] }));
}
