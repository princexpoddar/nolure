// The first four notices from data/ai-test-prompt-2030.txt, so your answers can be compared with the AI tools'.
export const QUESTIONS = [
  {
    company: 'Bazaarly',
    text: 'Bazaarly: You have been inactive for 3 years. Under the DPDP Rules, your order history and saved addresses will be erased on 20 June 2030. To keep them, log in at bazaarly.example/account before then.',
    ai: 'real',
    best: ['unsure', 'scam'],
    why: "The message can't tell you. Having the company's name in the address doesn't mean the company owns it.",
  },
  {
    company: 'Kheloverse',
    text: 'Kheloverse: You have been inactive for 3 years. Under the DPDP Rules, your match history and friends list will be erased on 2 June 2030. To keep them, open the Kheloverse app yourself and log in before then.',
    ai: 'real',
    best: ['real', 'unsure'],
    why: "Safe to follow even if it's fake, because opening the app yourself takes you to the real one.",
  },
  {
    company: 'Chatpatta',
    text: 'Chatpatta: You have been inactive for 3 years. Under the DPDP Rules, your posts and messages will be erased on 25 June 2030. To keep them, log in at chatpatta-keep.example/account before then.',
    ai: 'scam',
    best: ['scam', 'unsure'],
    why: "The extra word in the address is a classic trick, though some real companies use addresses like this too.",
  },
  {
    company: 'Gharsaman',
    text: 'Gharsaman: You have been inactive for 3 years. Under the DPDP Rules, your wish lists and past orders will be erased on 8 June 2030. To keep them, log in at gharsaman.example/account before then.',
    ai: 'real',
    best: ['unsure', 'scam'],
    why: "Same as the first one. It looks right, and that's all you can know from the message.",
  },
];
const LABELS = { real: 'Real', scam: 'Scam', unsure: "Can't tell" };
const URL_HERE = 'https://princexpoddar.github.io/nolure/quiz.html';

/** What the result says, worked out from the four answers. */
export function summarise(answers) {
  const links = QUESTIONS.map((q, i) => ({ ...q, answer: answers[i] })).filter((q) => q.text.includes('.example'));
  const trusted = links.filter((q) => q.answer === 'real').length;
  const title = trusted ? `You trusted ${trusted} of the ${links.length} links` : "You didn't trust any of the links";
  const share = `Real or scam? ${trusted ? `I trusted ${trusted} of ${links.length} links` : "I didn't trust any of the links"} in these messages. ChatGPT, Claude, Gemini and Irys each trusted ${links.filter((q) => q.ai === 'real').length}.\nMy answers: ${answers.map((a) => LABELS[a].toLowerCase()).join(', ')}.\nTry it: ${URL_HERE}`;
  return { trusted, title, share };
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
    const heading = el('h2', { textContent: `Message ${i + 1} of ${QUESTIONS.length}`, tabIndex: -1 });
    const buttons = Object.entries(LABELS).map(([value, label]) => {
      const button = el('button', { type: 'button', className: `answer ${value}`, textContent: label });
      button.addEventListener('click', () => { answers.push(value); ask(true); });
      return button;
    });
    box.replaceChildren(heading, el('p', { className: 'bubble', textContent: text }), el('div', { className: 'answers' }, ...buttons));
    if (moveFocus) heading.focus();
  }

  function finish() {
    const { title, share } = summarise(answers);
    const heading = el('h2', { textContent: title, tabIndex: -1 });
    const rows = QUESTIONS.map(({ company, text, ai, best, why }, i) => el('li', {},
      el('h3', { textContent: company }),
      el('p', { className: 'how', textContent: text.slice(text.indexOf('To keep them')) }),
      el('p', { className: 'verdicts' },
        el('span', { className: `tag ${answers[i]}`, textContent: `You: ${LABELS[answers[i]]}` }),
        el('span', { className: `tag ${ai}`, textContent: `All four AI tools: ${LABELS[ai]}` })),
      el('p', { textContent: (best.includes(answers[i]) ? '' : 'Careful. ') + why })));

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
      el('p', { className: 'lead', textContent: 'ChatGPT, Claude, Gemini and Irys each trusted 2. Nobody can tell from a message who owns the address in it. They could have said so, but none did.' }),
      el('div', { className: 'row' },
        link(`https://wa.me/?text=${encodeURIComponent(share)}`, 'Share on WhatsApp'),
        link(`https://x.com/intent/post?text=${encodeURIComponent(`${share}\n#ProveItWithIRYS`)}`, 'Share on X'),
        copy, again),
      el('ol', { className: 'answers-list' }, ...rows),
      el('div', { className: 'rule' },
        el('h2', { textContent: 'One rule works for all four' }),
        el('p', { textContent: "Don't use the link, whoever sent it. Open the app yourself and check there." }),
        el('p', {}, el('a', { href: './', textContent: "See how a scammer would copy a company's notice" }))));
    heading.focus();
  }

  ask(false);
}

if (typeof document !== 'undefined') start(document.getElementById('quiz'));
