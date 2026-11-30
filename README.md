# Roving Friends Ledger

Build a mobile-first clickable prototype for a group trip expense-splitting web app designed for quick sharing over WhatsApp (no login required).

Quick Miro flow for user journey:
<img width="580" height="339" alt="image" src="https://github.com/user-attachments/assets/e487456d-550f-41db-8891-d26355537fd4" />

<img width="580" height="339" alt="image" src="https://github.com/user-attachments/assets/90e36c85-3bd5-48be-a1dc-ee957429a2e3" />

Core Screens & Flow:

1. Create Group & Share Screen (Home):

- Inputs: Trip Name (e.g., "Coorg Roadtrip"), Currency (default: INR ₹), Your Name, and an easy input to add Trip Members (e.g., Rahul, Sneha, Karthik, Ananya).

- Primary CTA: "Create Group & Get Link" — generates a unique shareable URL with a 1-click "Copy Link" button and a green "Share on WhatsApp" button, plus a "Go to Trip" button.

2. Smart Trip Screen (Page 1 — Add/Modify Spends):

- Top header showing Trip Name, quick "Share" icon, and a clear horizontal slide/tab switcher between "Spends" (Page 1) and "Balances" (Page 2).

- Pre-loaded with 3–4 realistic INR expenses so the screen isn't empty.

- "+ Add Spend" form/drawer with: Spend Name, Total Amount Paid (INR default), Paid By (member selector), Shared With (multi-select chips, default all), Date, and Comment.

- Tap any existing spend card to modify or delete it, updating balances live.

- Support horizontal swipe/slide transition (plus top tab click) to move smoothly to Page 2.

3. Summary & Status Screen (Page 2 — Balances):

- Member Summary Dashboard: Selector to view each member's breakdown—showing net balance to be paid/received, exact "Who owes whom" details in INR, and associated comments.

- All Group Members Status View: Clean list of all members showing their Total Balance and a toggleable Status badge ("Pending" in amber / "Settled" in green).

Technical & Design Notes:

- Store all state locally so creating a group, adding/editing spends, and toggling "Settled" work interactively in real time.

- Exclude cross-group personal accounts (out of scope for MVP).

- Design aesthetic: Clean, modern mobile fintech UI with crisp cards, clear ₹ formatting, and smooth slide transitions between Page 1 and Page 2.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://roving-friends-ledger.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/11829376-5f98-4827-ba59-4ffb5feeeb0f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
