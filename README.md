# SkipQ 🎟️ Wait anywhere. Arrive on your turn.

> A queue shouldn’t be a place. SkipQ turns it into a live token on your phone.

**Live demo:** https://rishwanthkumarbandari.github.io/SkipQ/

Hospitals, banks, government offices and colleges share one problem: people lose hours standing in line without knowing when their turn will come. SkipQ is a full-stack, real-time virtual queue that answers three questions: *Where am I? How long? Which counter?*

## ⚡ The 30-second story

1. **Speak or tap** to book a token: “book SBI”, “मेरा नंबर क्या है”, “నా టోకెన్ ఎక్కడ ఉంది”.
2. **Track it live** with your position and estimated wait.
3. **Show your QR ticket** at the counter.
4. **Rate the visit** to help the next person choose.

## ✨ What makes it different

| Feature | Why it matters |
|---|---|
| 🎙️ **Voice in English, Hindi and Telugu** | Booking, status and cancellation by speaking, including Romanised Hindi and Telugu phrases |
| ⏱️ **Self-correcting wait times** | ETA learns from the last 20 completed visits instead of relying on a fixed guess |
| 🔄 **Real-time queue** | Socket.IO pushes queue changes without a page refresh |
| 📱 **QR verification** | Staff scan a ticket with the camera to check its status |
| 🚶 **Walk-ins included** | People without the app join the same fair line |
| 🔔 **Alerts** | In-app notifications, with optional SMS or WhatsApp |

## 👥 Two sides, one system

**Visitors:** browse service centres, see fees and required documents, book or cancel tokens, view history, rate visits.

**Admins:** call the next token, complete or skip, pause a queue, add or remove counters, register walk-ins, scan QR tickets, and view analytics and feedback.

## 🧠 How it works

```mermaid
flowchart LR
    A[Visitor] -->|voice or tap| B[React app]
    S[Staff] -->|manage queue| B
    B -->|REST + JWT| C[Express API]
    C --> D[(SQLite)]
    C -->|Socket.IO live updates| B
    C -.optional.-> E[SMS / WhatsApp]
```

**Wait estimate:** `(people ahead ÷ open counters) × average service time`

## 🛠️ Engineering decisions

- **Transactional token numbering**, so each booking gets its own number.
- **One active token per user**, to prevent queue hoarding.
- **Passwords hashed with bcrypt**, JWT sessions and role-based admin routes.
- **Rate limiting** on login and registration.
- **One rating per completed visit**, so feedback is tied to real tokens.

**Stack:** React 19 · Vite · Tailwind CSS 4 · React Router · Node.js · Express 5 · Socket.IO · SQLite · Web Speech API · GitHub Actions + Pages

## 🚀 Run it locally

Requires Node.js 22.

```bash
git clone https://github.com/rishwanthkumarbandari/SkipQ.git
cd SkipQ

# Terminal 1: API
cd server
npm install
cp .env.example .env    # set JWT_SECRET and ADMIN_PASSWORD
npm run dev             # http://localhost:4000

# Terminal 2: web app (from the SkipQ folder)
cd client
npm install
echo "VITE_API_URL=http://localhost:4000" > .env
npm run dev
```

Voice input works best in Chrome or Edge.

## 🗺️ Roadmap

- [ ] Automated tests for queue logic
- [ ] PostgreSQL for multi-branch scale
- [ ] Separate staff accounts for each organisation
- [ ] “You’re 3 away” push alerts
- [ ] Installable offline-friendly PWA

## 📌 Note

This is a portfolio project. Organisation names and details are sample data, with no affiliation or endorsement.

## 👨‍💻 Built by

**Rishwanth Kumar Bandari** · [GitHub](https://github.com/rishwanthkumarbandari)

I enjoy turning everyday frustrations into working software, and I’m open to software development opportunities. If your team builds products people rely on, let’s talk.
