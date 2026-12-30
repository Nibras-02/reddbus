# Task 1 test checklist: travel community

Start the server and the client first (see `README.md`). Passwords are in `server/.env`.
Use a normal window for one member and an Incognito window for another.

| # | What the task says | Where it is | How to test it | OK |
| --- | --- | --- | --- | --- |
| 1 | Share bus journey stories, travel tips and photos | Community, Write a post | Log in as `demo@reddbus.example`. Publish one Journey story, one Travel tip and one Photos post with 2 pictures. All three appear in the feed with their type. | ☐ |
| 2 | Create posts | Post page | Edit your post, then delete another one. Only your own posts have Edit and Delete. | ☐ |
| 3 | Comment on and like others' content | Any post | In Incognito, log in as `arjun@reddbus.example`. Like the post, write a comment, reply to a comment, like a comment. Reload: the numbers stay. Liking your own post is refused. | ☐ |
| 4 | Forums and discussion boards by topic: routes, destinations, travel advice | Community, left side | Open a board under each of the three topics. Each shows only its own posts. Try search, type and sort. Admin, Boards adds a new board. | ☐ |
| 5 | Only verified users can post | Write a post | Log in as `newbie@reddbus.example`. Write a post opens the verify page instead, and posts have no comment box. | ☐ |
| 6 | Becoming verified | Sign up | Create a new account. Take the 6-digit code from the server terminal (or your email). After entering it you can post. | ☐ |
| 7 | Report inappropriate posts | Report button | Report one post as `arjun`, `kavya` and `imran`. After the third report it is hidden for everybody. A second report by the same member is refused. | ☐ |
| 8 | Review or remove posts | Menu, Moderation (admin) | Publish the reported post again with Publish it. Report another one and use Remove with a reason. The author sees the reason on their profile. History lists each decision. | ☐ |
| 9 | Automatic check | Write a post | Write a post with the words "free money". It waits for a moderator and others cannot see it. | ☐ |
| 10 | Stop a member who misuses the community | Moderation or a member's profile | Pause posting for 7 days. That member cannot post until you allow it again. | ☐ |
| 11 | Share selected content on social media | Share button | Open Share on a post. WhatsApp, Facebook, X, Telegram and Email open with the post's link, and Copy link copies it. Instagram copies the link and opens Instagram, where you paste it in a story or message. Previews with title and photo need the live site. | ☐ |
| 12 | Bring people back to the platform | Shared link | Open the copied link in Incognito. The post opens with an invitation to join. As the author, reload the post: "1 person came back through it". | ☐ |
| 13 | Activity visible on profiles | Click any member's name | The profile shows posts, comments and likes, with tabs, totals and badges. | ☐ |
| 14 | Popular content is highlighted | Community, right side, and start page | Trending now, Editor picks and Top contributors are shown. A post with 10 points gets the Popular badge (like 1, comment 2, share 3). As admin, use Make editor pick. | ☐ |

## The community is part of the bus booking app

| # | Where | How to test it | OK |
| --- | --- | --- | --- |
| 15 | Search results | Search Kochi to Munnar. Traveller posts about that route are below the buses. | ☐ |
| 16 | Post page | Open a post with a route. See buses opens the search for that route. | ☐ |
| 17 | My trips, Completed | As `demo`, press Write about this trip. The route is already filled in. | ☐ |

## Booking (base app)

| # | How to test it | OK |
| --- | --- | --- |
| 18 | Search Bengaluru to Chennai for tomorrow, use the filters, choose 2 seats, fill in the passengers, pay (demo) and see the ticket. | ☐ |
| 19 | Open the same bus in Incognito. Your 2 seats are taken. | ☐ |
| 20 | Cancel the ticket. The refund is shown and the seats are free again. | ☐ |
| 21 | As admin, open Admin, Departures. Set a delay on a booked bus and see it on the ticket. | ☐ |
