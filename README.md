# ReddBus

Bus tickets across India, with a travel community built in.
Made with MongoDB, Express, Angular and Node.js (MEAN).

| Folder | What is inside |
| --- | --- |
| `client/` | Angular website |
| `server/` | Express API, sample data, tests |
| `api/` | Small file that lets Vercel run the server |
| `docs/` | Test checklist for each task |

## Run it on Windows

You need Node 24 and MongoDB running as a service.
Open the `reddbus` folder in VS Code, then open a terminal in it.

**First time only**

```
npm run install:all
npm run setup
npm run seed
```

- `setup` creates `server/.env` with random secrets, passwords and keys for push messages.
- `seed` adds cities, buses, discussion boards and sample members.

Warnings from `npm audit` are about build tools only. Do not run `npm audit fix --force`, it can break the versions.

After you copy in a newer version of the project, stop both terminals and run `npm run install:all` and
`npm run setup` once more. Values that are already in `server/.env` are kept.

**Every time**, use two terminals:

```
npm run server
```

```
npm run client
```

Open http://localhost:4200

### Accounts for testing

The passwords are in `server/.env`.

| Email | Password | Use it for |
| --- | --- | --- |
| `admin@reddbus.example` | `ADMIN_PASSWORD` | Admin and moderation |
| `demo@reddbus.example` | `DEMO_PASSWORD` | Verified member with a finished trip |
| `arjun@`, `kavya@`, `imran@reddbus.example` | `DEMO_PASSWORD` | More verified members |
| `newbie@reddbus.example` | `DEMO_PASSWORD` | Member who has not verified the email |

### Emails and verification codes

Without email settings, codes and all other emails are printed in the `npm run server` terminal.
To send real emails, turn on 2-step verification in the Google account, create an
[app password](https://myaccount.google.com/apppasswords), and put both values in `server/.env`:

```
SMTP_USER=yourname@gmail.com
SMTP_PASS=the 16 letter app password
```

### Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Runs all tests. They use their own database, `reddbus_test` |
| `npm run build` | Builds the website for production |
| `npm run seed -- --reset` | Deletes the local data and adds the sample data again |

## Put it online (GitHub, MongoDB Atlas, Vercel)

1. **GitHub.** Create an empty repository and push this folder. `.gitignore` keeps `.env` out.
2. **Atlas.** Create a free cluster and a database user. Under Network Access allow `0.0.0.0/0`,
   because Vercel has no fixed address. Copy the connection string and add the database name
   `reddbus` before the `?`.
3. **Sample data.** In a PowerShell terminal in this folder:

   ```
   $env:MONGODB_URI="your Atlas connection string"
   npm run seed
   ```

   Close that terminal afterwards, so later commands use the local database again.
   The live accounts get the passwords from your `server/.env`.
4. **Vercel.** Import the repository and keep the root folder and all build settings as they are;
   `vercel.json` sets them. The Node version comes from `package.json`. Add these environment variables, then deploy:

   | Name | Value |
   | --- | --- |
   | `MONGODB_URI` | The Atlas connection string |
   | `JWT_SECRET` | A long random text, different from the local one |
   | `PUBLIC_URL` | The live address, for example `https://reddbus.vercel.app` |
   | `SMTP_USER`, `SMTP_PASS` | Gmail address and app password, needed for all emails |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Copy both from `server/.env`. Needed for push messages |
   | `CRON_SECRET` | A random text of letters and numbers, at least 16 long |

5. **Reminders on time.** Vercel's free plan runs a timer only once a day. ReddBus also looks for due reminders
   while people visit the site. To have them checked every 30 minutes even when nobody is there, open the GitHub
   repository, Settings, Secrets and variables, Actions, and add two repository secrets: `SITE_URL` (the live address)
   and `CRON_SECRET` (the same text as in Vercel). The workflow is in `.github/workflows/notifications.yml`.
   GitHub may start it some minutes late.

## How the important parts work

- **No double booking.** Every taken seat is one document with a unique index on trip and seat.
  If two people press the button together, MongoDB accepts only one.
- **Seat hold.** Seats are held for 10 minutes while the person pays, then freed automatically.
- **Notifications.** An event (booking, cancellation, new time, reminder, offer) writes one entry into the member's
  history and one delivery record for email and one for push. Each record has its own status and log.
  Temporary problems are tried again after 1, 5, 30 and 120 minutes. Two servers can never send the same message
  twice, because a message is claimed in the database first.
- **Push status is real.** The browser reports back when it showed a message and when somebody opened it.
  For email, "Sent" means that the mail server accepted it.
- **Notification texts** are in `server/src/i18n/notifications.js`. Only facts are stored, so the history follows a language change.
- **Payment is a demo.** No card details are asked for.
- **Departures** are created from the timetable when somebody searches a date, so the site never runs out of buses.
- **Login** uses a cookie that page scripts cannot read.
- **Photos** are made smaller in the browser and stored in MongoDB, because Vercel has no permanent disk.
- **Languages.** English, Hindi, Tamil, Telugu and Malayalam. The English sentence is the key, and the translations
  are in `client/src/app/i18n/`. Only the chosen language is downloaded. A sentence without a translation is shown in
  English. The choice is saved in the browser for guests and in the account for members. The server sends its errors
  as an English sentence with values, so the website translates them like every other text.
- **One more language.** Copy `client/src/app/i18n/hi.ts`, translate the right side, and add the language to
  `client/src/app/core/i18n.ts`. For emails and push messages, add it to `server/src/i18n/notifications.js` and
  `server/src/i18n/cities.js`. The tests tell you which sentence is missing.
- **Buses for every pair of cities.** The first search between two cities adds their daily buses, for the next 90 days.
  A route that an admin adds or closes stays as the admin made it.
- **Colours** come from `client/src/styles/tokens.css`.

## Credits

Fonts: Anek (OFL). Icons: Lucide (ISC) and Simple Icons (CC0). The sample photos come from Wikimedia Commons; see `docs/PHOTO_CREDITS.md`.
