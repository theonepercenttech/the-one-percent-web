# The One Percent

The website of The One Percent. One percent better. Every day.

It's a plain static site: no build step, no server, no trackers. Open `index.html` through any local web server to run it, for example:

```
python3 -m http.server
```

- `index.html`: the page and its words
- `css/site.css`: the look, by day and by night
- `js/tiles.js`, `js/site.js`: the tiles, the red piece, Kasar's bridge and the message box
- `sound/close.mp3`: the closing tune, played once at the end when Sound is on

**Before launch:** remove `<meta name="robots" content="noindex">` from `index.html`. It keeps search engines away until the site is on its own address.

The fonts are Archivo and Anek Devanagari, cut down to the letters this page uses, under the SIL Open Font License. Its text is in `fonts/`.
