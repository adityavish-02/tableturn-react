# Contributing to TableTurn Frontend

## Development Workflow

1. Install Node.js 22+ dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` pointing `VITE_API_BASE_URL` at your backend (`http://localhost:8001`).
3. Run checks before committing:
   ```bash
   npm run lint
   npm run test:coverage
   npm run build
   ```
4. Use Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).
5. Never commit `.env` or real credentials.
