# Contributing

You need Node 20 or later. There's nothing to install.

```
npm test         # the tests
npm run bench    # how many lures the pattern check catches
npm run web      # the web page, at localhost:4173
```

## Good first things to do

**Get a lure past it.** Paste a scam message into [the page](https://princexpoddar.github.io/nolure/) under "I received a message". If it finds nothing, open an issue with the message. Change any real link, phone number or name first.

**Write the notice in your language.** The approved wording is only in English and Hindi. It needs someone who speaks the language well, not a machine translation. The wording is in [src/draft.js](src/draft.js) and month names come from `LOCALES` in [src/dates.js](src/dates.js).

**Add a notice you found.** Add a row to [data/notices.csv](data/notices.csv) with the link and what's in it. The counts on the page and in the README need updating too.

## Pull requests

- Keep each one to a single change, with a test for it.
- No dependencies, please. It's part of why people can trust what they paste.
- `isApproved` must never read anything except the date from the message. Everything else has to come from the team, or a scammer's words could be approved.
