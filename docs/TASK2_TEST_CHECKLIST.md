# Task 2 test checklist: notifications

## After you replace the files

Stop both terminals (Ctrl + C) first, then run in the `reddbus` folder:

```
npm run install:all
npm run setup
npm run seed -- --reset
```

- `install:all` adds two small server libraries and the fonts for Hindi, Tamil, Telugu and Malayalam.
- `setup` adds the keys for push messages to `server/.env`. Your passwords stay the same.
- `seed -- --reset` **deletes all local accounts, posts and bookings** and adds the new sample posts and photos.
  Skip it if you want to keep your test data; Task 2 works without it.

Then start `npm run server` and `npm run client` again.

**To send real emails**, put your Gmail address and app password in `server/.env` (see `README.md`) and start the
server again. Without them, each email is printed in the server terminal.
Addresses that end with `.example` can never receive email. To get a real one, type your own email address
in the booking form.

## What the task asks for

| # | What the task says | Where it is | How to test it | OK |
| --- | --- | --- | --- | --- |
| 1 | Booking confirmation | After payment | Log in as `demo@reddbus.example`, book a seat with **your own email** in the form, and pay. The bell shows 1, the email arrives, and the ticket is under Notifications. | ☐ |
| 2 | Push notifications | Bell, Settings | Press Turn on push on this device and allow it in the browser. Press Send a test notification. A message appears on your desktop. Click it: ReddBus opens. If nothing appears on Windows, turn on notifications for Chrome in Windows Settings, System, Notifications. | ☐ |
| 3 | Cancellation | Ticket | Cancel a ticket. The message names the refund. Then, as admin, cancel a booked bus in Admin, Departures: the passenger gets "Your bus is cancelled" with the full refund. | ☐ |
| 4 | Schedule change | Admin, Departures | Set a delay with a note on a booked bus. The passenger gets the new time, the earlier time and the note. Set the delay to 0: "Back on time". | ☐ |
| 5 | Journey reminder | Settings, Remind me | See "Test a reminder" below. | ☐ |
| 6 | Promotional offers, opt in and opt out | Settings, Offers | Offers are off at first. Switch on Send me offers. As admin, open Admin, Notifications, write an offer for Mumbai to Goa and send it. Only members who asked for offers get it, and it opens the buses of that route. | ☐ |
| 7 | Stop offers from the email | Offer email | Open the Stop offers link at the end of the offer email. It works without a login. Offers are off in the settings. | ☐ |
| 8 | Choose channels and topics | Settings | Switch off Email for Booking confirmations and book again. No email comes, and the history says "Switched off in the settings". | ☐ |
| 9 | Delivery status | Notifications, and Admin, Notifications | Each message shows Sent, Delivered, Opened, Trying again, Failed or Not sent, with the reason. The admin page has totals and a log of all messages. | ☐ |
| 10 | Retry | Notifications | See "Test a retry" below. | ☐ |
| 11 | Localization | Settings, Language of notifications | Choose हिन्दी, தமிழ், తెలుగు or മലയാളം and send a test. The email, the push message and the whole history are in that language. (The rest of the website is translated in Task 3.) | ☐ |
| 12 | Notification history in the app | Bell | All and Unread, a filter by topic, Mark all as read, and Show more. Clicking a title opens the ticket. | ☐ |
| 13 | Works on a phone | Phone size | In Chrome press F12, then Ctrl + Shift + M. The bell stays in the header beside the menu. | ☐ |

### Test a reminder

1. As `demo`, open the notification settings and tick **1 hour**.
2. As admin, open Admin, Timetable. Add a departure for Kochi to Munnar that leaves **about 65 minutes from now**, with today's weekday ticked.
3. As `demo`, book a seat on that bus for today and pay.
4. Wait until one hour before departure (about 5 minutes). Within half a minute the reminder arrives. It comes only once.

### Test a retry

You need Gmail set up for this one.

1. In `server/.env`, add one extra letter at the end of `SMTP_PASS`, save, and start the server again.
2. Send a test notification. Email shows **Trying again** with the time of the next attempt.
   The server tries after 1, 5, 30 and 120 minutes, and then marks it as Failed.
3. Put the right password back, start the server again, and press **Try again now**. It changes to Sent.

## Also in this zip

| # | What you asked for | How to test it | OK |
| --- | --- | --- | --- |
| 14 | UPI payment failed once | `npm run server` no longer restarts by itself. Book and pay with UPI. | ☐ |
| 15 | Instagram | Share on a post, then Instagram. The link is copied and Instagram opens. | ☐ |
| 16 | More posts | Every board has at least 3 posts (after the reset). | ☐ |
| 17 | Real photos | 10 posts have real photos with a credit line (after the reset). | ☐ |
| 18 | Dropdowns | The city lists and the other dropdowns are light and tidy. | ☐ |
