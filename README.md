# nolure

Checks "we're about to erase your data" notices for anything a scammer could swap out.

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

## Try it

Needs Node 20 or later. There's nothing to install.

```
npm run web                                                      # the web page, at localhost:4173
node cli.js draft --company Acme --date 2028-11-13 --lang hi     # safe wording, en or hi
node cli.js lint --company Acme notice.txt                       # pass only that wording
node cli.js lint --loose notice.txt                              # only look for known lures
node cli.js check message.txt                                    # check a message you received
node cli.js dates 2024-03-01                                     # when the 3-year clock runs out
```

The web page shows your notice next to a scammer's version of it. It runs entirely in your browser, so what you paste is never sent anywhere.

As a GitHub Action:

```yaml
- uses: princexpoddar/nolure@main
  with:
    files: notices/*.txt
    company: Acme
```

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

The first version filled those gaps from the notice itself. A review got "share your OTP with our agent" through the data list, so I rebuilt it. Those tricks are now tests.

## The dates

The 3-year clock runs from someone's last activity or "the commencement of" the Rules, whichever is later. The Rules commence in stages and don't say which stage counts, so nolure shows both: November 2028 or May 2030 for anyone inactive since before then. [tcsa.in](https://www.tcsa.in/learn/is-the-dpdp-act-in-force), [dpdprules.org](https://dpdprules.org/blog/dpdp-retention-rule-8-explained) and [dpdpa.com](https://www.dpdpa.com/templates/dpdp-erasure-notice-48-hours.html) got to November 2028 first.

This covers only the 3-year rule. Companies can delete data earlier under their own policies or other parts of the Act.

## What it can't do

- Catch every lure. Patterns miss things, so a quiet result means "nothing obvious", not "safe".
- Stop a scammer adding a link to a copied notice. That only looks wrong if people know your real notices never have one, so tell them in the app too.
- Tell you a message is genuine. It never says so.
- Give legal advice. The built-in wording follows [Rule 8](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) but no lawyer has reviewed it.

## Where the idea comes from

Leaving links out of customer messages isn't new. [Lenny Zeltser](https://zeltser.com/customer-emails-like-phishing) wrote about it years ago, and [Singapore's banks agreed to drop them](https://www.mas.gov.sg/news/media-releases/2022/mas-and-abs-announce-measures-to-bolster-the-security-of-digital-banking) from customer emails and SMS in 2022. nolure turns it into a check for India's erasure notices. To run the 3-year clock itself, see [dpdp-kit](https://github.com/yogesh2902/dpdp-kit).

## Licence

MIT. Built with Claude Code for Irys Prove & Build.
