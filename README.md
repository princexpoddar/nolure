# nolure

Big apps in India will soon have to warn you before erasing your data. nolure checks that the warning has no link, number or code a scammer could swap. **[Try it in your browser](https://princexpoddar.github.io/nolure/)** or **[watch the 3-minute demo](https://youtu.be/WwUiWHWg9h0)**.

[![Two copies of the same notice. The scammer's has a different login link.](web/preview.png)](https://princexpoddar.github.io/nolure/)

```
$ nolure lint --company ShopKaro examples/bad.txt examples/good.txt
FAIL examples/bad.txt
  link       "shopkaro.example/keep"
             Remove it. Say "open the app yourself" instead.
  phone      "98765 43210"
             Remove it. Point to the help section inside the app.
  ...
ok   examples/good.txt
```

## Why

Rule 8(2) of India's DPDP Rules starts on 13 May 2027. It makes large shopping, social and gaming apps warn people who've been inactive for 3 years that their data will be erased unless they log in, get in touch or use their data rights.

That's the same pattern as [CERT-In's sample phishing mail](https://www.csk.gov.in/documents/CERT-In%20NCSAM%20Book_20231002_182603_0000.pdf) (page 4): you've been inactive, you'll lose something, act now.

You can't stop scammers copying a notice. But if your real ones never have a link, number or code, a plain copy only sends people to your real app. The scammer has to add something, and that gives the fake away.

Teams are already writing these. On 28 December 2026 I found [19 public versions of this notice](data/notices.csv) from 17 sources: 2 published templates, 2 samples in articles and 15 in open-source code. 8 have a login link, 11 have a link, phone number or email, and none warns about scams. The rule doesn't mention links, so that isn't a breach. There are surely more I didn't find.

I also wrote [12 test notices](data/ai-test-prompt.txt) for four made-up companies, three each, and asked ChatGPT, Claude, Gemini and Irys: real, scam or can't tell? Within each three, only the way to log in changed. **In 120 answers, none ever said "can't tell".**

| | No link | Company's name in the link | Lookalike link |
|---|---|---|---|
| ChatGPT, Claude, Gemini, 2028 or 2030 dates | real | real | scam |
| Irys, 2030 dates | real | real | scam |
| Irys, 2028 dates | scam | scam | scam |

Irys looked the rule up and decided 2028 was too early, which is one of the two readings [below](#the-dates). With [2030 dates](data/ai-test-prompt-2030.txt), all four trusted every link that just had the company's name in it, though none could know who owned it. That's one run per date on ChatGPT (free), Gemini and Irys, and four Claude runs ([all answers](data/ai-test.csv)). Most runs had all 12 messages in one chat, so the tools could compare them. Treat it as a hint.

People didn't do better. I sent 26 people I know a [quiz](https://princexpoddar.github.io/nolure/quiz.html) with four of those notices and asked how many they'd marked real: 3 said one, 5 said two, 7 said three and 11 said all four. Three of the four have a link, so **at least 23 of the 26 trusted one that could have been fake**. I only have the number each person sent me, and they don't stand for everyone in India.

## How big is this?

- **Who has to send it:** shopping and social apps with 2 crore or more registered users in India, and online gaming apps with 50 lakh or more ([Third Schedule](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)).
- **Who could get it:** 29 to 30 crore people in India shopped online in 2025 ([Bain](https://www.bain.com/insights/how-india-shops-online-2026/)). If 1 in 10 of them has a single shopping account they've left for 3 years, that's about 3 crore notices. The 1 in 10 is my guess, because no app publishes this.
- **What cyber fraud already costs:** people in India filed 24 lakh financial fraud complaints in 2025 and reported losing ₹22,495 crore ([Home Ministry](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2226441)). That's every kind of cyber fraud. I haven't found a case of this one yet, so there's still time to fix the wording.

## Try it

Needs Node 20 or later. There's nothing to install.

```
npm run web                                                      # the web page, at localhost:4173
node cli.js draft --company Acme --date 2028-11-13 --lang hi     # safe wording, en or hi
node cli.js lint --company Acme notice.txt                       # pass only that wording
node cli.js lint --loose notice.txt                              # only look for known lures
node cli.js forge notice.txt                                     # see a scammer's version of it
node cli.js scan path/to/code                                    # find these notices in a codebase
node cli.js check message.txt                                    # check a message you received
node cli.js dates 2024-03-01                                     # when the 3-year clock runs out
```

The web page shows your notice next to a scammer's version of it. There's also a [30-second quiz](https://princexpoddar.github.io/nolure/quiz.html) to see if you'd trust the links the AI tools trusted. Both run entirely in your browser, so what you paste or answer is never sent anywhere.

Let your AI assistant use it, so it checks a notice while writing it:

```
claude mcp add nolure -- npx -y github:princexpoddar/nolure mcp --company Acme
```

It works with any assistant that supports [MCP](https://modelcontextprotocol.io). Your assistant can draft a notice, but only the exact approved wording passes. You set the company name and data when you start it, so the assistant can't slip anything in through them.

As a GitHub Action:

```yaml
- uses: princexpoddar/nolure@main
  with:
    files: notices/*.txt
    company: Acme
```

Each problem is marked on its own line in the pull request.

In code:

```js
import { forgeCopy, isApproved, lintNotice } from 'nolure';
lintNotice('Tap here to keep your account').lures; // what to remove, and why
forgeCopy('Log in at acme.example').parts;         // the scammer's version, with changes marked
isApproved(notice, { company: 'Acme' });           // true only for the approved wording
```

## How the gate works

`lint` doesn't try to judge your notice. It builds the approved wording from the company name and data list you give it, and passes the file only if it matches. The one thing it reads from the file is the date, which has to be real and not before 13 November 2028.

So any other wording fails, including wording that's harmless. To use your own, have someone check it, save it with a `{date}` gap (plus `{company}` and `{data}` if you want them) and pass it with `--template file.txt`.

Spacing counts too, so don't wrap lines in the middle of a paragraph. If your name ends like a web address, leave the ending off: `Shaadi`, not `Shaadi.com`.

The first version filled those gaps from the notice itself. A review got "share your OTP with our agent" through the data list, so I rebuilt it. Those tricks are now tests.

## How good is the pattern check?

Not good enough to rely on, which is why the gate doesn't.

`--loose` and the web page look for links, phone numbers, emails, social accounts, payment requests, codes, OTP requests, reply requests, app installs and QR codes, in English, Hindi, Hinglish, Tamil and Bengali. A separate AI agent wrote 360 messages without seeing the code, half of them harmless. Each set was scored once before I looked at it:

| Set | Lures caught | Harmless passed |
|---|---|---|
| 1 | 52 of 60 | 59 of 60 |
| 2, harder | 36 of 60 | 50 of 60 |
| 3, harder | 27 of 60 | 50 of 60 |

I fixed what I could after each round, so `npm run bench` now shows 159 of 180 and 172 of 180. Those messages have been seen, so expect new ones to score more like set 3.

The gate rejects all 360, harmless ones included, because it only accepts wording you've already approved.

It's fast enough to check every notice before sending: over 1,000 a second on my laptop. `npm test` also throws 2,000 junk messages at it and changes an approved notice one character at a time, and none of them gets approved.

## How good is the scan?

It's for finding places to look, not for clearing a project. I had the source files for 13 of the 19 notices, and `scan` finds the notice in all 13. Five of those have a login link, and it shows the link in four. The fifth is added in another file.

I tuned it on those files, so expect it to miss some in yours. It also flagged 65 of about 3,570 other files, mostly privacy policies and other account-deletion emails.

## The dates

The 3-year clock runs from someone's last activity or "the commencement of" the Rules, whichever is later. The Rules commence in stages and don't say which stage counts, so nolure shows both: November 2028 or May 2030 for anyone inactive since before then. [tcsa.in](https://www.tcsa.in/learn/is-the-dpdp-act-in-force), [dpdprules.org](https://dpdprules.org/blog/dpdp-retention-rule-8-explained) and [dpdpa.com](https://www.dpdpa.com/templates/dpdp-erasure-notice-48-hours.html) got to November 2028 first.

This covers only the 3-year rule. Companies can delete data earlier under their own policies or other parts of the Act.

## What it can't do

- Stop a scammer adding a link to a copied notice. That only looks wrong if people know your real notices never have one, so tell them in the app too.
- Tell you a message is genuine. It never says so.
- Give legal advice. The built-in wording follows [Rule 8](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) but no lawyer has reviewed it.

## Where the idea comes from

Leaving links out of customer messages isn't new. [Lenny Zeltser](https://zeltser.com/customer-emails-like-phishing) wrote about it years ago, and [Singapore's banks agreed to drop them](https://www.mas.gov.sg/news/media-releases/2022/mas-and-abs-announce-measures-to-bolster-the-security-of-digital-banking) from customer emails and SMS in 2022. nolure turns it into a check for India's erasure notices. To run the 3-year clock itself, see [dpdp-kit](https://github.com/yogesh2902/dpdp-kit).

## Help out

Got a scam message past it, or speak a language it doesn't? See [CONTRIBUTING](CONTRIBUTING.md).

## Licence

MIT. Built with Claude Code for Irys Prove & Build.
