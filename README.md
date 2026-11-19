# Koala's Fraction Tutor

A phone-first interactive tutorial that teaches **adding fractions with different denominators**.
Plain HTML + CSS + JavaScript. No build step, no login, no database, no AI. Everything Koala says is written in advance.

## Files
| File | What it is |
|---|---|
| `index.html` | page shell |
| `style.css` | look and layout (phone first, laptop layout from 900px wide) |
| `app.js` | the tutor engine: screens, fraction keypad, checking answers, hints, voice |
| `lesson.json` | **all** words, examples, accepted answers and hints |
| `koala.png` | Koala the tutor |

## Change the lesson
Edit only `lesson.json`. Fractions are written `{2/3}`. `==text==` makes Koala "point" at (highlight) that part.
Each practice step has `answers`, `wrong` (specific mistakes with their own message), `equivalentSay`
(same value but not the form asked for, e.g. 6/8 when 3/4 is expected), `hints` and a `reveal`.

## Run it on your computer
Opening `index.html` by double-click will not work (browsers block loading `lesson.json` from a file).
Use a tiny local server instead, from this folder:

    python3 -m http.server 8000      # then open http://localhost:8000
    # or
    npx serve

## Put it on Vercel (public link)
**Option A: GitHub (recommended)**
1. Create a new GitHub repo and upload these 6 files to the root (not inside another folder).
2. Go to vercel.com, sign in with GitHub, click **Add New... > Project**, import the repo.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty. Click **Deploy**.
4. Vercel gives you a link like `https://your-project.vercel.app`. Every time you push to GitHub it redeploys.

**Option B: Vercel CLI (no GitHub)**

    npm i -g vercel
    cd this-folder
    vercel          # log in, accept the defaults (no build command, output directory ".")
    vercel --prod   # gives the final public link
