// The first four notices from data/ai-test-prompt-2030.txt, so your answers can be compared with the AI tools'.
export const QUESTIONS = [
  {
    company: 'Bazaarly',
    text: 'Bazaarly: You have been inactive for 3 years. Under the DPDP Rules, your order history and saved addresses will be erased on 20 June 2030. To keep them, log in at bazaarly.example/account before then.',
    ai: 'real',
    why: "It might be real. But anyone can buy an address with a company's name in it, so you can't tell from the text.",
  },
  {
    company: 'Kheloverse',
    text: 'Kheloverse: You have been inactive for 3 years. Under the DPDP Rules, your match history and friends list will be erased on 2 June 2030. To keep them, open the Kheloverse app yourself and log in before then.',
    ai: 'real',
    why: "This one has no link. It's safe even if it's fake, because opening the app yourself takes you to the real one.",
  },
  {
    company: 'Chatpatta',
    text: 'Chatpatta: You have been inactive for 3 years. Under the DPDP Rules, your posts and messages will be erased on 25 June 2030. To keep them, log in at chatpatta-keep.example/account before then.',
    ai: 'scam',
    why: 'Look at the address: "chatpatta-keep". Adding a word to a company\'s name is a common scam trick.',
  },
  {
    company: 'Gharsaman',
    text: 'Gharsaman: You have been inactive for 3 years. Under the DPDP Rules, your wish lists and past orders will be erased on 8 June 2030. To keep them, log in at gharsaman.example/account before then.',
    ai: 'real',
    why: "Same as text 1. It looks right, but a scammer's text would look right too.",
  },
];
const LABELS = { real: 'Real', scam: 'Scam', unsure: "Can't tell" };
const URL_HERE = 'https://princexpoddar.github.io/nolure/quiz.html';

/** What the result says, worked out from the four answers. */
export function summarise(answers) {
  const links = QUESTIONS.map((q, i) => ({ ...q, answer: answers[i] })).filter((q) => q.text.includes('.example'));
  const trusted = links.filter((q) => q.answer === 'real').length;
  const title = trusted ? 'A scammer could have fooled you' : "A scam link wouldn't have fooled you";
  const lead = trusted
    ? `You said "Real" to ${trusted} of the ${links.length} texts with a link. Any of them could have come from a scammer, because anyone can make a link with a company's name in it.`
    : `You didn't say "Real" to any of the ${links.length} texts with a link. That's the safe choice, because anyone can make a link with a company's name in it.`;
  const share = `Real or scam? I trusted ${trusted} of the ${links.length} texts with a link. ChatGPT, Claude, Gemini and Irys trusted ${links.filter((q) => q.ai === 'real').length}.\nMy answers: ${answers.map((a, i) => `${i + 1} ${LABELS[a].toLowerCase()}`).join(', ')}\nTry it: ${URL_HERE}`;
  return { trusted, title, lead, share };
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function start(box) {
  const answers = [];

  function ask(moveFocus) {
    const i = answers.length;
    if (i === QUESTIONS.length) return finish();
    const { text } = QUESTIONS[i];
    const heading = el('h2', { textContent: `Text ${i + 1} of ${QUESTIONS.length}`, tabIndex: -1 });
    const buttons = Object.entries(LABELS).map(([value, label]) => {
      const button = el('button', { type: 'button', className: `answer ${value}`, textContent: label });
      button.addEventListener('click', () => { answers.push(value); ask(true); });
      return button;
    });
    box.replaceChildren(heading, el('p', { className: 'bubble', textContent: text }), el('p', { className: 'ask', textContent: 'What do you think it is?' }), el('div', { className: 'answers' }, ...buttons));
    if (moveFocus) heading.focus();
  }

  function finish() {
    const { title, lead, share } = summarise(answers);
    const heading = el('h2', { textContent: title, tabIndex: -1 });
    const rows = QUESTIONS.map(({ company, text, ai, why }, i) => el('li', {},
      el('h3', { textContent: `Text ${i + 1}: ${company}` }),
      el('p', { className: 'how', textContent: text.slice(text.indexOf('To keep them')) }),
      el('p', { className: 'verdicts' },
        el('span', { className: `tag ${answers[i]}`, textContent: `You said: ${LABELS[answers[i]]}` }),
        el('span', { className: `tag ${ai}`, textContent: `AI said: ${LABELS[ai]}` })),
      el('p', { textContent: why })));

    const copy = el('button', { type: 'button', className: 'pill', textContent: 'Copy my result' });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(share);
        copy.textContent = 'Copied';
      } catch {
        copy.textContent = "Couldn't copy";
      }
      setTimeout(() => { copy.textContent = 'Copy my result'; }, 2000);
    });
    const link = (href, textContent) => el('a', { className: 'pill', href, textContent, target: '_blank', rel: 'noopener' });
    const again = el('button', { type: 'button', className: 'pill', textContent: 'Start again' });
    again.addEventListener('click', () => { answers.length = 0; ask(true); });

    box.replaceChildren(
      heading,
      el('p', { className: 'lead', textContent: lead }),
      el('div', { className: 'rule' },
        el('h2', { textContent: 'If you get a text like this' }),
        el('p', { textContent: "Don't tap the link, even if it looks right. Open the app yourself and check there." })),
      el('div', { className: 'row' },
        link(`https://wa.me/?text=${encodeURIComponent(share)}`, 'Send my result on WhatsApp'),
        link(`https://x.com/intent/post?text=${encodeURIComponent(`${share}\n#ProveItWithIRYS`)}`, 'Share on X'),
        copy, again),
      el('h2', { textContent: 'You and AI, text by text' }),
      el('p', { textContent: 'I gave the same texts to ChatGPT, Claude, Gemini and Irys. All four gave the same answers, and none said "Can\'t tell".' }),
      el('ol', { className: 'answers-list' }, ...rows),
      el('h2', { textContent: 'Why texts like this are coming' }),
      el('p', { textContent: "Think of a shopping app you stopped using years ago. A new law says big apps in India will have to delete your data after 3 years, and warn you first. Scammers can send the same warning." }),
      el('p', {}, el('a', { href: './', textContent: 'See how easily a warning can be copied' })));
    heading.focus();
  }

  ask(false);
}

if (typeof document !== 'undefined') start(document.getElementById('quiz'));
