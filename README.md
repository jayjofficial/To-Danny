# To-Danny

An interactive unfolding envelope and letter to Daniel, backed by Convex for open tracking and replies.

## Convex Development Setup

This project is wired to your Convex development deployment:
- **Cloud URL:** `https://woozy-deer-859.convex.cloud`
- **HTTP Actions URL:** `https://woozy-deer-859.convex.site`

To push the Convex schema and HTTP endpoints to your dev deployment (requires Node.js):

```bash
npm install
npx convex dev
```

### Convex Tables & Endpoints
- `envelopeOpens` table — logs each envelope open with timestamp and optional metadata (`POST /api/open`, inspectable in the Convex dashboard or via `GET /api/stats`).
- `replies` table — stores notes Daniel writes back from inside the unfolded letter (`GET /api/replies`, `POST /api/replies`).
