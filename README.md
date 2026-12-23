# SalesCRM

Single-file HTML prototype of SalesCRM: dashboard, pipeline board, leads, contacts and companies, tasks, visits, team activities, insights and automations, with linked previews so every person, company and deal opens in a drawer. Dark and light themes, responsive down to mobile.

**Prototype with demo data.** No backend; everything runs in the browser.

- Introduction: https://yonaa.github.io/sales-crm/
- Demo: https://yonaa.github.io/sales-crm/demo/

## Spacing

Settings > Appearance > Spacing switches between Comfort and Compact, and the browser remembers it. Compact is the default with a mouse on a wide window: 14px text, 36px controls, never text below 12px. Phones and touch screens use Comfort.

## Structure

- `index.html` – introduction page for clients
- `demo/index.html` – the whole app (markup, CSS, data and JS in one file)
- `smoke.js` – jsdom smoke test

## Test

```sh
node smoke.js            # tests ./demo/index.html, or: node smoke.js path/to/file.html
```

`smoke.js` needs jsdom: run `npm i jsdom`, or set `JSDOM_PATH` to an existing copy.
