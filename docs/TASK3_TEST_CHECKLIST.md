# Task 3 test checklist: languages

## After you replace the files

Stop both terminals (Ctrl + C) first. Then start them again in the `reddbus` folder:

```
npm run server
```

```
npm run client
```

There is nothing new to install, and no new seed is needed. Your accounts, posts and bookings stay.

## What the task asks for

| # | What the task says | Where it is | How to test it | OK |
| --- | --- | --- | --- | --- |
| 1 | A dedicated language selector | Header, globe button | Open it without logging in. It lists English, हिन्दी, தமிழ், తెలుగు and മലയാളം. On a phone it is beside the menu. | ☐ |
| 2 | Multiple languages | Every page | Choose தமிழ். Open the start page, a bus search, a bus with its seats, Community, one post, Log in and Sign up. All texts of the website are in Tamil. Do the same with the other three. | ☐ |
| 3 | Texts, labels and buttons, also for members and admins | My trips, Notifications, Account, Moderation, Admin | Log in and open each page and each tab in one of the languages. | ☐ |
| 4 | Validation messages | Bus, passenger details | Choose a seat, press Continue, and then Continue to payment with empty fields. The message under the field is in your language. | ☐ |
| 5 | Error messages | Log in | Type a wrong password. The error is in your language. **Leave it on the page and change the language:** the same error changes too. | ☐ |
| 6 | Notifications | Bell | Change the language. The notification history changes with it. Send a test from Settings: the push message and the email are in your language. The short messages at the bottom of the page are too. | ☐ |
| 7 | No page reload | Log in | Type something in the email field and change the language. The page does not reload and your text is still there. | ☐ |
| 8 | Saved for the next visit (guest) | Any page | Without logging in, choose हिन्दी. Close the browser and open the site again. It is in Hindi. | ☐ |
| 9 | Saved for the user, on every device | Two browsers | Log in as `demo@reddbus.example` in Chrome and choose മലയാളം. Open Edge, where the site is in English, and log in as the same member. It changes to Malayalam. | ☐ |
| 10 | Open pages on other devices follow | Two browsers | Stay logged in in both. Change the language in Chrome. Within about a minute Edge changes by itself. | ☐ |
| 11 | Fallback to the default language | `client/src/app/i18n/ta.ts` | Find the line that starts with `'Search buses'`, put `//` in front of it and save. In Tamil, only that button is now in English. Remove the `//` again. | ☐ |
| 12 | Accessible | Any page | Press Tab until the globe button is marked, press Enter, Tab and Enter. The language changes without a mouse. Screen readers get the language too. | ☐ |

**These stay as they were written, and that is right:** posts and comments of members, names of people, bus operators
and boarding stops. The small calendar of the date field belongs to the browser and uses the language of the browser.

The translations were written with care, but no native speaker has read them yet. Ask a friend for each language to
look through the pages before you submit.

## Also in this zip

| # | What you asked for | How to test it | OK |
| --- | --- | --- | --- |
| 13 | Buses are always available | Search Bengaluru to Ahmedabad for 4 to 8 January, and any two other cities. Every pair has buses for the next 90 days. | ☐ |
| 14 | The bus picture shows up | Start page, on a wide window and on a phone size (F12, then Ctrl + Shift + M). The whole bus is visible. | ☐ |
| 15 | New ReddBus logo | Header, browser tab, and the picture of shared links. If the tab still shows the old one, press Ctrl + F5. | ☐ |
| 16 | Login and search on the live site | After the push, open https://reddbus.vercel.app, log in and search. A problem in the push library can no longer stop them. | ☐ |

## Tasks 1 and 2

The language touches every page, so do these again: one post with a comment and a like (Task 1, checks 1 to 3), one
booking with payment and cancellation (Task 1, checks 18 to 20), and one test notification (Task 2, check 2).

## The live site

Commit and push as before. Vercel builds it by itself. Task 3 needs **no new variables** in Vercel.
