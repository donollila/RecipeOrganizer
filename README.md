# Recipe organizer (working title)

Save recipes from photos, PDFs or pasted text, build a grocery list, and find out when to start cooking so every dish is ready on time. By DonO Holdings LLC. Early prototype.

Plain HTML and JavaScript, no build step. Recipes stay in the visitor's own browser (`localStorage` key `recipe-organizer-1`, photos in IndexedDB).

## Two ways recipes get read
- **Opened in Claude:** Claude reads the pages, on the viewer's own Claude plan.
- **Opened anywhere else:** the page reads printed text on the device with Tesseract, then sorts it with simple rules (`parseText`). It is free and private but less accurate, and it can't read handwriting.

## Files
- `index.html`: the whole app
- `lib/pdf`: pdf.js 3.11.174 (Apache 2.0)
- `lib/tesseract`: Tesseract.js 7 and English data (Apache 2.0)
- `test/app.test.js`: run `node test/app.test.js` with Playwright installed

To run it on a computer: `python3 -m http.server` in this folder, then open http://localhost:8000
