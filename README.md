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

You need Node 22.12 or newer (24 is fine) and MongoDB running as a service.
Open the `reddbus` folder in VS Code, then open a terminal in it.

**First time only**

```
npm run install:all
npm run setup
npm run seed
```

- `setup` creates `server/.env` with random secrets and passwords.
- `seed` adds cities, buses, discussion boards and sample members.

Warnings from `npm audit` are about build tools only. Do not run `npm audit fix --force`, it can break the versions.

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

### Verification codes

Without email settings, codes are printed in the `npm run server` terminal.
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
   `vercel.json` sets them. Add these environment variables, then deploy:

   | Name | Value |
   | --- | --- |
   | `MONGODB_URI` | The Atlas connection string |
   | `JWT_SECRET` | A long random text, different from the local one |
   | `PUBLIC_URL` | The live address, for example `https://reddbus.vercel.app` |
   | `SMTP_USER`, `SMTP_PASS` | Gmail address and app password, needed for verification codes |

## How the important parts work

- **No double booking.** Every taken seat is one document with a unique index on trip and seat.
  If two people press the button together, MongoDB accepts only one.
- **Seat hold.** Seats are held for 10 minutes while the person pays, then freed automatically.
- **Payment is a demo.** No card details are asked for.
- **Departures** are created from the timetable when somebody searches a date, so the site never runs out of buses.
- **Login** uses a cookie that page scripts cannot read.
- **Photos** are made smaller in the browser and stored in MongoDB, because Vercel has no permanent disk.
- **Texts** in the website go through the `t` pipe, and colours come from `client/src/styles/tokens.css`,
  so languages and dark mode can be added without touching every page.

## Credits

Font: Anek Latin (OFL). Icons: Lucide (ISC) and Simple Icons (CC0). The sample pictures were drawn for this project.
