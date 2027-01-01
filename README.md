<p align="center">
  <img src="docs/images/cover.png" alt="Bir Bölüm Daha: track the shows and movies you watch, mark episodes, rate them, keep notes" width="100%">
</p>

<h3 align="center">
  <a href="https://ozgeylmash.github.io/bir-bolum-daha/">Open the app</a>
  &nbsp;·&nbsp;
  <a href="#add-it-to-your-phone">Add it to your phone</a>
  &nbsp;·&nbsp;
  <a href="#questions">Questions</a>
</h3>

**Bir Bölüm Daha** (Turkish for “one more episode”) remembers where you left off in every show. Add your shows and movies, tick off episodes with one tap, rate them and write down what you thought.

It's free, with no ads and no account. Your library stays on your phone. The app speaks **English** and **Turkish**.

## What you can do

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/watch.png" alt="Watch screen with the next episode, shows in progress and upcoming episodes" width="300"><br>
      <b>Pick up where you left off</b><br>
      The next episode of every show is on the first screen, along with air dates for what's coming.
    </td>
    <td width="50%" align="center">
      <img src="docs/images/title.png" alt="Show page with watched episodes, a rating and a comment" width="300"><br>
      <b>Rate and comment on any episode</b><br>
      Write it down while it's fresh. If you skipped ahead, mark the earlier episodes in one go.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/library.png" alt="Library screen with posters, search and filters" width="300"><br>
      <b>Keep everything in one library</b><br>
      Search, filter and sort. Favorites and dropped shows have their own filters.
    </td>
    <td width="50%" align="center">
      <img src="docs/images/stats.png" alt="Stats screen with total watch time and a weekly chart" width="300"><br>
      <b>See how much you watch</b><br>
      Total time, your weekly pace, how you rate things and your latest comments.
    </td>
  </tr>
</table>

It also opens offline and follows your phone's dark theme.

<p align="center">
  <img src="docs/images/watch-dark.png" alt="Watch screen in the dark theme" width="260">
  <img src="docs/images/title-dark.png" alt="Show page in the dark theme" width="260">
</p>

<p align="center"><sub>The shows and movies in these screenshots are fictional.</sub></p>

## Add it to your phone

There's nothing to download from a store. You install it from your browser.

### iPhone and iPad

1. Open [the app](https://ozgeylmash.github.io/bir-bolum-daha/) in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. From now on, open it from its icon on the Home Screen.

> [!IMPORTANT]
> Start adding shows **after** you've put the app on your Home Screen. iPhone keeps the two separate, so anything you add in Safari won't carry over.

### Android

1. Open [the app](https://ozgeylmash.github.io/bir-bolum-daha/) in **Chrome**.
2. Choose **Add to Home screen** from the menu.

## Get posters and episode names automatically

Show and movie details come from [TMDB](https://www.themoviedb.org). You need to add a free key once:

1. Create a free TMDB account.
2. Request a key for personal use on the [API page](https://www.themoviedb.org/settings/api) and copy it.
3. In the app, go to **Stats → Settings**, paste the key and tap **Save**.

After that, searching for a name is enough: the poster, summary, seasons, episode names and air dates fill themselves in. The app works without a key too. You type the details yourself, and it draws a poster for you.

## Questions

<details>
<summary><b>Can anyone else see my library?</b></summary>
<br>
No. Your library, ratings and comments are stored on your device only, and the app has no server of its own. TMDB receives only the searches and lookups for titles you search for or follow.
</details>

<details>
<summary><b>How do I change the language?</b></summary>
<br>
Go to <b>Stats → Settings → Language</b>. The app starts in your phone's language if that's Turkish, and in English otherwise. If you've added a TMDB key, names and summaries change too. Anything you rewrote yourself stays as it is.
</details>

<details>
<summary><b>What happens when I get a new phone?</b></summary>
<br>
On the old phone, go to <b>Stats → Settings → Back up</b> and save the file. On the new one, choose <b>Restore from backup</b> in the same place, then add your TMDB key again.
</details>

<details>
<summary><b>Is my library kept if I delete the app?</b></summary>
<br>
No, it's deleted with the app, so back it up first. A backup now and then is a good idea anyway.
</details>

<details>
<summary><b>Why are some episodes missing from the weekly chart?</b></summary>
<br>
When you mark several episodes at once, the app can't know when you watched them, so it doesn't guess. They still count toward your total time. To place one on the chart, open the episode and enter the date.
</details>

<details>
<summary><b>Will it notify me about new episodes?</b></summary>
<br>
No. With a TMDB key, upcoming episodes appear under <b>Coming soon</b> on the Watch screen.
</details>

## Something wrong, or an idea to share?

[Tell me here](https://github.com/ozgeylmash/bir-bolum-daha/issues/new/choose). For a problem, it helps to know your phone model and what you were doing when it happened.

## For developers

Plain HTML, CSS and JavaScript modules. No framework, no build step, no dependencies.

```bash
git clone https://github.com/ozgeylmash/bir-bolum-daha.git
cd bir-bolum-daha
npm start   # serves the app locally
npm test    # runs the tests (Node.js 21 or later)
```

<details>
<summary><b>Project structure</b></summary>

```text
index.html             Page skeleton and the add/edit dialog
css/style.css          All styling, light and dark
js/
  app.js               Entry point: routing, drawing, user actions
  model.js             Library entries, progress and statistics
  store.js             The library in memory, and the save queue
  database.js          IndexedDB layer
  tmdb.js              TMDB client
  form.js              Add/edit dialog
  backup.js            Backup and restore
  posters.js           Drawn posters and page header backgrounds
  i18n.js              Language selection and formatting
  i18n/                Interface text, one file per language
  toast.js             Short messages
  views/               Screens: watch, library, title page, stats
sw.js                  Offline support
tests/                 Tests for the model, languages and offline file list
```

**Adding a file:** list it in `sw.js` and increase `CACHE_VERSION`. The tests will tell you if you forget to list it.

**Adding a language:** copy `js/i18n/en.js`, translate it, and register it in `js/i18n.js`.

</details>

## Credits

- Show and movie details and posters: [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Typeface: [Figtree](https://github.com/erikdkennedy/figtree), under the [SIL Open Font License](fonts/LICENSE.txt).
